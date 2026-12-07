"""Create the TSAAT musical title sequence and the narrated preview card."""
from array import array
from functools import lru_cache
import hashlib
import math
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import wave
import xml.etree.ElementTree as ET

from PIL import Image, ImageColor, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
INTRO_SECONDS = 4
SIZE = (1440, 810)
FPS = 25
RATE = 48000
ART_X, ART_Y, ART_SCALE = 609, 174, 1.4
ACCENTS = {
    'shared': '#f0b674', 'dis': '#89baf1', 'cyber': '#d3afff',
    'find': '#ffa6ac', 'meas': '#b7df91', 'gov': '#79e2d2'
}


def ease(value):
    t = min(1, max(0, value))
    return t * t * (3 - 2 * t)


def mix(a, b, amount):
    return tuple(round(x + (y - x) * amount) for x, y in zip(a, b))


@lru_cache()
def font(size, bold=False):
    face = 'seguisb.ttf' if bold else 'segoeui.ttf'
    fonts = Path(os.environ.get('WINDIR', '/Windows')) / 'Fonts'
    if (fonts / face).exists():
        return ImageFont.truetype(str(fonts / face), size)
    return ImageFont.truetype('DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf', size)


def title_layout(title):
    words = title.split()
    for size in range(79, 38, -2):
        face = font(size, True)
        if face.getlength(title) <= 645:
            return face, [title]
        candidates = [((' '.join(words[:i]), ' '.join(words[i:]))) for i in range(1, len(words))]
        fits = [pair for pair in candidates if all(face.getlength(line) <= 645 for line in pair)]
        if fits:
            return face, min(fits, key=lambda lines: abs(face.getlength(lines[0]) - face.getlength(lines[1])))
    # Long custom workbook titles can occupy up to four lines.
    lines = []
    line = ''
    for word in words:
        if line and face.getlength(line + ' ' + word) > 645:
            lines.append(line)
            line = ''
        line = (line + ' ' + word).strip()
    return face, lines + [line]


def artwork():
    svg = ROOT / 'assets/terrain.svg'
    renderer = ROOT / 'scripts/render_intro_layers.cjs'
    key = hashlib.sha256(svg.read_bytes() + renderer.read_bytes()).hexdigest()[:12]
    cache = ROOT / 'build/intro-art' / key
    cache.mkdir(parents=True, exist_ok=True)
    names = ['grid', 'layer-bottom', 'layer-middle', 'layer-top']
    if not all((cache / (name + '.png')).is_file() for name in names):
        # Concurrent topic builds publish only completed PNGs.
        with tempfile.TemporaryDirectory(dir=cache) as stage:
            subprocess.run(['node', str(renderer), stage], cwd=ROOT, check=True)
            for name in names:
                filename = name + '.png'
                os.replace(Path(stage) / filename, cache / filename)
    layers = []
    for name in names:
        with Image.open(cache / (name + '.png')) as image:
            layers.append(image.convert('RGBA'))
    # The route is drawn in the original order of the vertices in the source SVG.
    route = ET.parse(svg).find(".//{*}g[@class='terrain-route']/{*}path")
    points = [(ART_X + float(x) * ART_SCALE, ART_Y + float(y) * ART_SCALE)
              for x, y in re.findall(r'(-?[\d.]+),(-?[\d.]+)', route.get('d'))]
    return layers, points


def backdrop():
    low_res = Image.new('RGB', (144, 81))
    px = low_res.load()
    for y in range(81):
        for x in range(144):
            glow = math.exp(-((x - 108) / 40) ** 2 - ((y - 44) / 32) ** 2)
            px[x, y] = mix((8, 22, 33), (18, 49, 67), glow)
    canvas = low_res.resize(SIZE, Image.Resampling.BICUBIC)
    draw = ImageDraw.Draw(canvas)
    # Survey grid confined to the terrain half of the frame.
    for x in range(716, 1394, 40):
        for y in range(152, 698, 40):
            draw.point((x, y), fill='#38616b')
    draw.line((72, 133, 1367, 133), fill='#28434e')
    draw.line((72, 696, 1367, 696), fill='#28434e')
    with Image.open(ROOT / 'assets/logo.png') as original:
        logo = original.convert('RGBA')
        logo.thumbnail((48, 50), Image.Resampling.LANCZOS)
    canvas.paste(logo, (73, 63), logo)
    draw.text((136, 84), 'TSAAT', font=font(34, True), fill='#e6f1f4', anchor='lm')
    draw.line((265, 72, 265, 104), fill='#47606e', width=1)
    draw.text((284, 87), 'User Guide', font=font(26), fill='#c7d9de', anchor='lm')
    return canvas


def draw_route(draw, points, lengths, progress, accent):
    if progress <= 0:
        return
    remaining = sum(lengths) * progress
    trail = [points[0]]
    for start, end, length in zip(points, points[1:], lengths):
        fraction = min(1, remaining / length)
        trail.append(tuple(a + (b - a) * fraction for a, b in zip(start, end)))
        remaining -= length
        if remaining <= 0:
            break
    draw.line(trail, fill=accent, width=4, joint='curve')
    x, y = trail[-1]
    draw.ellipse((x - 5, y - 5, x + 5, y + 5), fill='#f6faf9', outline=accent, width=2)


def build_preview_card(output, summary, group):
    """Lay out the spoken summary on a matching, legible terrain card."""
    canvas = backdrop()
    accent = ImageColor.getrgb(ACCENTS[group])
    layers, route = artwork()
    terrain = Image.new('RGBA', layers[0].size)
    for layer in layers:
        terrain.alpha_composite(layer)
    local_route = [(x - ART_X, y - ART_Y) for x, y in route]
    lengths = [math.dist(a, b) for a, b in zip(local_route, local_route[1:])]
    draw_route(ImageDraw.Draw(terrain), local_route, lengths, 1, accent)
    terrain.thumbnail((525, 320), Image.Resampling.LANCZOS)
    canvas.paste(terrain, (883, 260), terrain)

    for size in range(54, 29, -2):
        face = font(size, True)
        lines = []
        line = ''
        for word in summary.split():
            candidate = (line + ' ' + word).strip()
            if line and face.getlength(candidate) > 845:
                lines.append(line)
                line = word
            else:
                line = candidate
        lines.append(line)
        if len(lines) <= 5 and all(face.getlength(line) <= 845 for line in lines):
            break
    else:
        raise ValueError('Walkthrough preview is too long for the title card.')
    leading = round(face.size * 1.23)
    top = 430 - len(lines) * leading // 2
    draw = ImageDraw.Draw(canvas)
    draw.line((74, top-44, 111, top-44), fill=accent, width=3)
    draw.text((124, top-45), 'WALKTHROUGH PREVIEW', anchor='lm', fill=accent, font=font(23, True))
    for i, line in enumerate(lines):
        draw.text((72, top+i*leading), line, anchor='lt', fill='#edf6f5', font=face)
    canvas.save(output)


def make_frames(title, group_label, accent):
    base = backdrop()
    layers, route = artwork()
    lengths = [math.dist(a, b) for a, b in zip(route, route[1:])]
    face, lines = title_layout(title)
    line_height = round(face.size * 1.13)
    top = 377 - len(lines) * line_height // 2
    for frame in range(INTRO_SECONDS * FPS):
        t = frame / FPS
        canvas = base.copy()
        draw = ImageDraw.Draw(canvas)
        label = group_label.upper()
        label_y = top - 45
        reveal = ease((t + 0.05) / 0.48)
        draw.line((74, label_y, 74 + round(37 * reveal), label_y), fill=accent, width=3)
        draw.text((124, label_y - 1), label, anchor='lm', fill=mix((17, 32, 44), accent, reveal),
                  font=font(20, True))
        for i, line in enumerate(lines):
            amount = ease((t + 0.07 - 0.10 * i) / 0.65)
            draw.text((70, top + i * line_height + round((1 - amount) * 19)), line, anchor='lt',
                      fill=mix((11, 26, 37), (237, 246, 245), amount), font=face)
        for i, layer in enumerate(layers):
            amount = ease((t + 0.17 - i * 0.13) / 0.78)
            if amount > 0:
                alpha = layer.getchannel('A')
                if amount < 1:
                    alpha = alpha.point(lambda a: round(a * amount))
                canvas.paste(layer, (ART_X, ART_Y + round(42 * (1 - amount))), alpha)
        draw_route(draw, route, lengths, ease((t - 0.82) / 1.55), accent)
        if t >= 2.22:
            x, y = route[-1]
            radius = 8 + 26 * ease((t - 2.22) / 0.93)
            ring = mix(accent, (24, 51, 61), 0.87 * ease((t - 2.22) / 1.15))
            draw.ellipse((x - radius, y - radius, x + radius, y + radius), outline=ring, width=2)
        yield canvas


def write_jingle(output):
    # An eight-beat phrase. Soft electric-piano partials carry the motif;
    # quiet D-major and G-major voicings support it below the speech range.
    track = [0.0] * (INTRO_SECONDS * RATE)
    def note(start, midi, length, gain, pad=False):
        frequency = 440 * 2 ** ((midi - 69) / 12)
        offset = round(start * RATE)
        for i in range(min(round(length * RATE), len(track) - offset)):
            t = i / RATE
            attack = min(t / (0.10 if pad else 0.017), 1)
            release = min((length - t) / (0.22 if pad else 0.12), 1)
            phase = 2 * math.pi * frequency * t
            tone = math.sin(phase) + (0.12 if pad else 0.25) * math.sin(phase * 2)
            if not pad:
                tone += 0.12 * math.exp(-t * 7) * math.sin(phase * 3)
            track[offset + i] += gain * attack * release * math.exp(-t * (1.15 if pad else 3.6)) * tone
    for start, chord, duration in [(0, (50, 57, 61, 66), 1.65),
                                  (1.51, (43, 55, 59, 64), 1.0),
                                  (2.47, (50, 57, 62, 66), 1.39)]:
        for i, midi in enumerate(chord):
            note(start + 0.025 * i, midi, duration, 0.043, pad=True)
    for start, midi, length in [(0.08, 66, 0.49), (0.50, 69, 0.36), (0.77, 74, 0.57),
                                (1.39, 73, 0.29), (1.63, 71, 0.41), (2.06, 69, 0.34),
                                (2.51, 66, 0.30), (2.80, 74, 1.09)]:
        note(start, midi, length, 0.20)
    samples = array('h', (round(v * 32767) for v in track))
    if sys.byteorder == 'big':
        samples.byteswap()
    with wave.open(str(output), 'wb') as stream:
        stream.setparams((1, 2, RATE, 0, 'NONE', 'not compressed'))
        stream.writeframes(samples.tobytes())


def build_intro(ffmpeg, output, title, group, group_label):
    """Write a standalone 4.0-second H.264/AAC title segment for a guide topic."""
    output = Path(output)
    output.parent.mkdir(parents=True, exist_ok=True)
    accent = ImageColor.getrgb(ACCENTS[group])
    with tempfile.TemporaryDirectory(dir=output.parent) as workspace:
        wav = Path(workspace) / 'theme.wav'
        write_jingle(wav)
        movie = Path(workspace) / 'intro.mp4'
        command = [str(ffmpeg), '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
                   '-s:v', '1440x810', '-r', str(FPS), '-i', 'pipe:0', '-i', str(wav), '-map', '0:v:0',
                   '-map', '1:a:0', '-c:v', 'libx264', '-threads', '2', '-preset', 'veryfast',
                   '-crf', '19', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-ac', '1',
                   '-ar', str(RATE), '-movflags', '+faststart', str(movie)]
        with subprocess.Popen(command, stdin=subprocess.PIPE) as process:
            try:
                for frame in make_frames(title, group_label, accent):
                    process.stdin.write(frame.tobytes())
            finally:
                process.stdin.close()
            if process.wait():
                raise RuntimeError('FFmpeg did not encode the walkthrough title sequence.')
        os.replace(movie, output)

