"""Animate the illustrated presenter from the final, timed narration track."""
from array import array
from bisect import bisect_right
from functools import lru_cache
from math import cos, log10, pi, sin, sqrt
from pathlib import Path
import subprocess
import sys
import wave

from PIL import Image, ImageDraw

FPS = 25
DIAMETER = 122
INSET = 14
PORTRAIT = Path(__file__).resolve().parents[1] / 'assets/walkthrough-presenter.png'
# Landmarks on the 620px square master of the selected cyber operations officer.
LIP_X = (273, 283, 295, 307, 321, 335, 348, 359, 369)
UPPER = (311, 309.8, 308, 306.7, 307.1, 305.7, 305.4, 305.9, 306.3)
LOWER = (311, 314.6, 317.8, 319.6, 320.4, 318.7, 315.7, 312.4, 306.3)
TEETH_X = (273, 282, 287, 294, 299, 305, 311, 318, 324, 332, 339, 344, 350, 356, 361, 369)
TEETH_BASE = (311, 312, 313.7, 315.9, 314.7, 315.9, 317.1, 316.9, 316.9, 315.8, 313.8,
              312.7, 311.4, 309.9, 307.9, 306.3)
# Each eye has a curved upper lid and a nearly level lower lid.
EYES = (
    ((236, 244, 251, 261, 268, 276, 284, 292),
     (214.4, 207.5, 203.5, 200.7, 201, 203, 208.5, 215.4),
     (214.4, 215.4, 216.7, 217, 216.5, 215.8, 214.8, 215.4)),
    ((337, 345, 353, 361, 369, 377, 384, 392),
     (213.5, 205.7, 200.3, 198.1, 198.5, 200.4, 204.3, 209.7),
     (213.5, 214, 214.4, 214.2, 213.7, 212.5, 210.9, 209.7)),
)


def through(value, src, dest):
    """Map between corresponding landmarks, extending the outer intervals."""
    index = min(len(src) - 2, max(0, bisect_right(src, value) - 1))
    a, b = src[index:index+2]
    return dest[index] + (dest[index+1] - dest[index]) * ((value - a) / max(.0001, b - a))


def warp_region(original, box, mapping, stride=3):
    left, top, right, bottom = box
    xs = [*range(left, right, stride), right]
    ys = [*range(top, bottom, stride), bottom]
    points = [[mapping(x, y) for x in xs] for y in ys]
    mesh = []
    for row, (y, y1) in enumerate(zip(ys, ys[1:])):
        for col, (x, x1) in enumerate(zip(xs, xs[1:])):
            quad = (points[row][col], points[row+1][col], points[row+1][col+1], points[row][col+1])
            mesh.append(((x-left, y-top, x1-left, y1-top), sum(quad, ())))
    return original.transform((right-left, bottom-top), Image.Transform.MESH, mesh, Image.Resampling.BICUBIC)


def articulate(original, jaw, shape):
    # Map the textured lips, teeth and skin separately. The teeth keep their
    # height as the jaw opens; the lower lip and chin follow the vowel.
    opened = jaw / 8
    rounded = max(0, -shape / 3)
    width = 1 + .045 * max(0, shape) - .32 * rounded
    left, right = LIP_X[0], LIP_X[-1]
    centre = (left+right)/2
    corners = (245, centre + (left-centre)*width, centre + (right-centre)*width, 397)

    def edges(sx):
        across = sin(pi * (sx-left)/(right-left)) ** .8
        upper, lower = through(sx, LIP_X, UPPER), through(sx, LIP_X, LOWER)
        old_gap = lower - upper
        high = upper + (1.6 - 3.7 * opened + 1.4 * rounded) * across
        new_gap = (.6 + (32 + 6 * rounded) * opened) * across
        low = high + new_gap
        base = min(lower-old_gap*.15, max(upper, through(sx, TEETH_X, TEETH_BASE)))
        teeth = min(new_gap * (.78 - .36 * rounded), base-upper)
        lower_teeth = min(new_gap * .08, old_gap * .08)
        return upper, base, lower, high, high+teeth, low-lower_teeth, low

    def inverse(x, y):
        weight = min(1, max(0, (y-278)/20), max(0, (386-y)/44))
        sx = x + weight * (through(x, corners, (245, left, right, 397)) - x)
        if not left < sx < right:
            return sx, y
        upper, base, lower, high, teeth, bottom, low = edges(sx)
        dest = (274, high-12, high, teeth, bottom, low,
                low+16, 365+(low-lower)*.23, 391)
        src = (274, upper-12, upper, base, lower-(lower-upper)*.08,
               lower, lower+16, 365, 391)
        return sx, through(y, dest, src)

    box = (244, 274, 398, 391)
    painted = original.copy()
    painted.paste(warp_region(original, box, inverse, stride=2), box[:2])
    # The smiling portrait contains a very thin shadow beneath the teeth.
    # Reveal the mouth interior as the jaw opens without stretching that seam.
    pixels = painted.load()
    for x in range(int(corners[1])+1, int(corners[2])):
        sx = through(x, corners, (245, left, right, 397))
        upper, base, lower, high, teeth, bottom, low = edges(sx)
        reveal = min(1, max(0, ((low-high)-(lower-upper))/5))
        if not reveal:
            continue
        for y in range(int(teeth)+1, int(bottom)+1):
            alpha = reveal * min(1, y-teeth, bottom-y)
            depth = (y-teeth)/(bottom-teeth)
            interior = (31+44*depth**2, 13+19*depth**2, 15+24*depth**2)
            pixels[x,y] = tuple(round(a*(1-alpha)+b*alpha) for a,b in zip(pixels[x,y], interior))
    return painted


def eyelid(original, xs, upper, lower, closed):
    box = (xs[0]-3, int(min(upper))-13, xs[-1]+3, int(max(lower))+14)
    def inverse(x, y):
        if not xs[0] < x < xs[-1]:
            return x, y
        top, bottom = through(x, xs, upper), through(x, xs, lower)
        gap = bottom-top
        high = top + gap*closed*.76
        low = bottom - gap*closed*.23
        return x, through(y, (box[1], high, low, box[3]), (box[1], top, bottom, box[3]))
    return box, warp_region(original, box, inverse, stride=2)


class Presenter:
    def __init__(self, portrait=PORTRAIT):
        with Image.open(portrait) as image:
            self.original = image.convert('RGB').resize((620, 620), Image.Resampling.LANCZOS)
        self.eyes = {}
        for blink, closed in [(1, .54), (2, .99)]:
            self.eyes[blink] = [eyelid(self.original, *eye, closed) for eye in EYES]
        size = DIAMETER * 4
        self.rim = Image.new('RGBA', (size, size))
        draw = ImageDraw.Draw(self.rim)
        draw.ellipse((0, 0, size-1, size-1), fill='#71bfb9')
        draw.ellipse((5, 5, size-6, size-6), fill='#0b2430')
        self.inset = 14
        inner = size - 2*self.inset
        self.mask = Image.new('L', (inner, inner))
        ImageDraw.Draw(self.mask).ellipse((0, 0, inner-1, inner-1), fill=255)

    @lru_cache(maxsize=72)
    def mouth(self, jaw, shape):
        return articulate(self.original, jaw, shape)

    @lru_cache(maxsize=160)
    def badge(self, jaw, shape, blink):
        face = self.mouth(jaw, shape)
        if blink:
            face = face.copy()
            for box, eye in self.eyes[blink]:
                face.paste(eye, box[:2])
        face = face.resize(self.mask.size, Image.Resampling.LANCZOS)
        result = self.rim.copy()
        result.paste(face, (self.inset, self.inset), self.mask)
        return result.resize((DIAMETER, DIAMETER), Image.Resampling.LANCZOS)


def spectrum_basis(rate, order):
    return [(hz, [(cos(2*pi*hz*k/rate), sin(2*pi*hz*k/rate)) for k in range(1, order+1)])
            for hz in range(220, 3421, 80)]


def vowel_formants(samples, basis):
    """Locate the first two resonances of voiced speech with an LPC envelope."""
    order = len(basis[0][1])
    windowed = [(samples[i] - .96*samples[i-1]) * (.54-.46*cos(2*pi*i/(len(samples)-1)))
                for i in range(1, len(samples))]
    corr = [sum(a*b for a, b in zip(windowed, windowed[k:])) for k in range(order+1)]
    error = corr[0]
    coeff = []
    for k in range(1, order+1):
        if error < 1:
            return 540, 1600
        reflection = -(corr[k] + sum(c*corr[k-j] for j, c in enumerate(coeff, 1))) / error
        reflection = max(-.999, min(.999, reflection))
        coeff = [a + reflection*b for a, b in zip(coeff, reversed(coeff))] + [reflection]
        error *= 1 - reflection*reflection
    response = []
    for hz, terms in basis:
        re = 1 + sum(c*r for c, (r, _) in zip(coeff, terms))
        im = sum(c*i for c, (_, i) in zip(coeff, terms))
        response.append((hz, 1 / max(1e-8, re*re + im*im)))
    peaks = [pair for i, pair in enumerate(response) if
             (i == 0 or pair[1] >= response[i-1][1]) and
             (i == len(response)-1 or pair[1] >= response[i+1][1])]
    first = max((p for p in peaks if p[0] < 1070), default=(540, 0), key=lambda p: p[1])[0]
    second = next((hz for hz, _ in peaks if hz > max(780, first+290)), 1600)
    return first, second


def speaking_poses(speech_wav):
    with wave.open(str(speech_wav)) as stream:
        if stream.getnchannels() != 1 or stream.getsampwidth() != 2:
            raise ValueError('The presenter requires the final mono 16-bit narration WAV.')
        rate = stream.getframerate()
        frame_count = stream.getnframes()
        if not frame_count:
            raise ValueError('The presenter requires a non-empty narration track.')
        pcm = array('h', stream.readframes(frame_count))
    if sys.byteorder != 'little':
        pcm.byteswap()
    down = max(1, round(rate/12000))
    samples = [sum(pcm[i:i+down])/down for i in range(0, frame_count, down)]
    rate_out = rate / down
    count = (frame_count*FPS + rate-1) // rate
    windows = [samples[round(i*rate_out/FPS):round((i+1)*rate_out/FPS)] for i in range(count)]
    rms = [sqrt(sum(x*x for x in part)/max(1,len(part))) for part in windows]
    speech_levels = sorted(value for value in rms if value > 65)
    reference = speech_levels[int(.87*(len(speech_levels)-1))] if speech_levels else 1
    basis = spectrum_basis(rate_out, 14)
    jaw = shape = 0
    # A blink is occasional and independent of the articulated speech.
    next_blink = 96
    blink_intervals = (129, 107, 162, 118, 149)
    blink_index = 0
    for i, (part, level) in enumerate(zip(windows, rms)):
        relative = 20*log10(max(1,level)/reference)
        if level < 28 or relative < -35 or len(part) < 35:
            jaw = shape = 0
        else:
            crossings = sum((a<0) != (b<0) for a,b in zip(part,part[1:])) / len(part)
            energy = max(0, min(1, (relative+32)/33))
            if crossings > .25 or (crossings > .18 and relative < -13):
                target_jaw, target_shape = .11+.12*energy, 1.65
            else:
                f1, f2 = vowel_formants(part, basis)
                target_jaw = (.10 + .86*max(0,min(1,(f1-210)/640))) * energy**.75
                target_jaw += .12*energy
                target_shape = max(-3, min(2, (f2-1550)/250))
                if f1 > 720:
                    target_shape *= .55
            jaw += .76 * (min(1,target_jaw) - jaw)
            shape += .68 * (target_shape - shape)
        blink = (1,2,1)[i-next_blink] if 0 <= i-next_blink <= 2 else 0
        if i == next_blink + 3:
            next_blink += blink_intervals[blink_index % len(blink_intervals)]
            blink_index += 1
        yield round(8*jaw), round(shape), blink


@lru_cache(maxsize=1)
def presenter():
    return Presenter()


def build_presenter_overlay(ffmpeg, speech_wav, output):
    """Render a small transparent 25fps MOV on the final body audio timeline."""
    output = Path(output)
    output.parent.mkdir(parents=True, exist_ok=True)
    command = [str(ffmpeg), '-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo',
               '-pixel_format', 'rgba', '-video_size', f'{DIAMETER}x{DIAMETER}', '-framerate', str(FPS),
               '-i', 'pipe:0', '-an', '-c:v', 'qtrle', '-pix_fmt', 'argb', '-threads', '1', str(output)]
    with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
        try:
            for pose in speaking_poses(speech_wav):
                encoder.stdin.write(presenter().badge(*pose).tobytes())
            encoder.stdin.close()
            if encoder.wait():
                raise subprocess.CalledProcessError(encoder.returncode, command)
        except BaseException:
            encoder.kill()
            raise
    return output


def presenter_filter(video='0:v', frame='1:v', out='presented'):
    """Add the presenter directly over the full-size lab capture."""
    return (f'[{video}]setsar=1[presenter_screen];'
            f'[presenter_screen][{frame}]overlay=x=W-w-{INSET}:y=H-h-{INSET}:shortest=1,'
            f'format=yuv420p[{out}]')

