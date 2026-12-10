"""Check the encoded presenter identity and lip motion against each soundtrack.

Add --compare-recordings after a media build to also compare the visible
workspace with its original Playwright footage. Takes optional topic IDs.
"""
import argparse
from array import array
import json
import math
from pathlib import Path
import shutil
from statistics import correlation, median
import subprocess
import sys

from PIL import Image, ImageChops, ImageStat

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from walkthrough_presenter import DIAMETER, INSET, presenter

FPS = 25
AUDIO_RATE = 8000
# Sample only the presenter's lips, keeping blinking eyes and the workspace
# behind the badge out of the motion measurement (1440 × 810 delivery frame).
MOUTH_X, MOUTH_Y, MOUTH_W, MOUTH_H = 1354, 730, 26, 19


def decode(ffmpeg, video, start, *options):
    return subprocess.check_output([
        ffmpeg, '-v', 'error', '-xerror', '-threads', '2', '-filter_threads', '1',
        '-ss', str(start), '-i', str(video), *options, 'pipe:1',
    ])


def pixel_distance(left, right):
    return sum(abs(a - b) for a, b in zip(left, right)) / len(left)


def sqrt_mean_square(samples):
    return math.sqrt(sum(value * value for value in samples) / len(samples))


def check_presenter_identity(ffmpeg, video, capture):
    # The workspace can differ everywhere outside the round overlay. Compare its
    # opaque pixels with the master, allowing for lip motion, blinks and H.264.
    reference = presenter().badge(0, 0, 0)
    mask = reference.getchannel('A').point(lambda value: 255 if value == 255 else 0)
    expected = reference.convert('RGB')
    width, height = capture['videoSize']['width'], capture['videoSize']['height']
    x, y = width - DIAMETER - INSET, height - DIAMETER - INSET
    intro = capture['introSeconds']
    preview = capture['preview']['durationSeconds']
    times = [intro + preview / 2]
    step = capture['secondsPerStep']
    times.extend(intro + preview + (i + 0.5) * step for i in range(len(capture['scenes'])))
    for time in times:
        raw = decode(ffmpeg, video, time, '-map', '0:v:0', '-frames:v', '1', '-vf',
                     f'crop={DIAMETER}:{DIAMETER}:{x}:{y}:exact=1', '-pix_fmt', 'rgb24',
                     '-threads:v', '1', '-f', 'rawvideo')
        frame = Image.frombytes('RGB', expected.size, raw)
        distance = max(ImageStat.Stat(ImageChops.difference(expected, frame), mask=mask).mean)
        assert distance < 10, f'{video.name}: presenter differs from the master at {time:g}s (error {distance:.1f})'


def check_framing(ffmpeg, video, time, reference, reference_time, label):
    # Compare the full frame except the region occupied by the presenter.
    width, height = 360, 202
    options = ['-map', '0:v:0', '-frames:v', '1', '-vf', f'scale={width}:{height}:flags=area',
               '-pix_fmt', 'rgb24', '-threads:v', '1', '-f', 'rawvideo']
    source = decode(ffmpeg, reference, reference_time, *options)
    rendered = decode(ffmpeg, video, time, *options)
    assert len(source) == len(rendered) == width * height * 3
    screen, portrait = [], []
    for y in range(height):
        for x in range(width):
            i = 3 * (y * width + x)
            difference = max(abs(source[i + k] - rendered[i + k]) for k in range(3))
            if x < 322 or y < 166:
                screen.append(difference)
            elif 333 <= x <= 348 and 174 <= y <= 189:
                portrait.append(difference)
    assert sum(screen) / len(screen) < 4, f'{video.name}: {label} differs from the source picture'
    assert median(portrait) > 12, f'{video.name}: expected presenter over {label}'


def check_topic(ffmpeg, topic, compare_recordings):
    capture = json.loads((ROOT / 'assets' / f'{topic}-walkthrough.json').read_text(encoding='utf-8'))
    video = ROOT / 'guide' / f'{topic}-walkthrough.mp4'
    intro = capture['introSeconds']
    preview_duration = capture['preview']['durationSeconds']
    check_presenter_identity(ffmpeg, video, capture)
    crop = f'crop={MOUTH_W}:{MOUTH_H}:{MOUTH_X}:{MOUTH_Y}:exact=1,format=gray'
    pixels = decode(ffmpeg, video, intro, '-map', '0:v:0', '-vf', crop,
                    '-fps_mode', 'passthrough', '-threads:v', '1', '-f', 'rawvideo')
    size = MOUTH_W * MOUTH_H
    frames = [pixels[i:i + size] for i in range(0, len(pixels), size)]
    assert len(pixels) == size * FPS * (capture['durationSeconds'] - intro), topic
    pcm = array('h')
    pcm.frombytes(decode(ffmpeg, video, intro, '-map', '0:a:0', '-ac', '1',
                         '-ar', str(AUDIO_RATE), '-f', 's16le'))
    if sys.byteorder != 'little':
        pcm.byteswap()
    samples = AUDIO_RATE // FPS
    assert len(pcm) >= (len(frames) - 1) * samples, f'{topic}: short narration'
    rms = []
    for i in range(0, len(pcm) - samples + 1, samples):
        rms.append(sqrt_mean_square(pcm[i:i + samples]))

    # Find the resting mouth from the final media itself. Leave a frame on each
    # side of a quiet sample for consonant release and AAC encoder padding.
    limit = min(len(frames), len(rms))
    quiet = [i for i in range(1, limit - 1) if max(rms[i - 1:i + 2]) < 64]
    loud = [i for i in range(limit) if rms[i] > 700]
    assert len(quiet) >= FPS and len(loud) >= 2 * FPS, f'{topic}: insufficient speech or pauses'
    examples = [frames[i] for i in quiet[::max(1, len(quiet) // 60)]]
    resting = bytes(round(median(channel)) for channel in zip(*examples))
    delta = [pixel_distance(frame, resting) for frame in frames]
    rest_level = median(delta[i] for i in quiet)
    talking_level = median(delta[i] for i in loud)
    assert talking_level > rest_level + 1.5, f'{topic}: mouth motion does not follow speech ({rest_level:.2f}, {talking_level:.2f})'
    # A single open-mouth still held through each line is not articulation.
    changes = sorted(pixel_distance(frames[i], frames[i - 1]) for i in loud if i and rms[i - 1] > 700)
    assert changes and changes[len(changes) * 4 // 5] > 0.8, f'{topic}: fixed mouth shape while speaking'
    # Compare against the real AAC envelope at offsets up to 400 ms in both
    # directions. A delayed talking overlay can still pass the cue-level check.
    energy = [min(1, max(0, (20 * math.log10(max(1, v) / 32768) + 53) / 30)) for v in rms[:limit]]
    radius = 10
    correlations = [(correlation(energy[radius:limit - radius], delta[radius + lag:limit - radius + lag]), lag)
                    for lag in range(-radius, radius + 1)]
    score, lag = max(correlations)
    assert score > .55 and abs(lag) <= 2, f'{topic}: lip/speech envelope correlation {score:.2f} at {lag} frames'
    preview_frames = round(preview_duration * FPS)
    preview_voiced = [i for i in loud if i < preview_frames]
    assert len(preview_voiced) >= FPS, f'{topic}: silent or missing preview narration'
    assert median(delta[i] for i in preview_voiced) > rest_level + 1, f'{topic}: silent presenter during spoken preview'
    # Detect an accidentally frozen mouth in any individual scenario cue.
    for s, scene in enumerate(capture['scenes']):
        length = capture['secondsPerStep'] / len(scene['captions'])
        for c in range(len(scene['captions'])):
            start = (preview_duration + s * capture['secondsPerStep'] + c * length) * FPS
            voiced = [i for i in loud if start <= i < start + length * FPS]
            assert voiced and median(delta[i] for i in voiced) > rest_level + 1, f'{topic}: no speaking mouth in cue {s + 1}.{c + 1}'
    if compare_recordings:
        folder = ROOT / 'build' / f'{topic}-recording'
        check_framing(ffmpeg, video, intro + preview_duration / 2, folder / 'preview-card.png', 0, 'preview card')
        step = capture['secondsPerStep']
        reference_time = capture.get('recordedSecondsPerStep', step) / step
        check_framing(ffmpeg, video, intro + preview_duration + 1, folder / 'step-1.webm', reference_time, 'scenario workspace')
        # Check the actual encoded sound against the master for every caption.
        source = ROOT / 'build' / 'narration' / topic / 'speech.wav'
        reference = array('h')
        reference.frombytes(decode(ffmpeg, source, 0, '-ac', '1',
                                   '-ar', str(AUDIO_RATE), '-f', 's16le'))
        if sys.byteorder != 'little':
            reference.byteswap()
        assert len(reference) == (capture['durationSeconds'] - intro) * AUDIO_RATE
        reference_rms = [sqrt_mean_square(reference[i:i + samples]) for i in range(0, len(reference), samples)]
        boundaries = [0, preview_frames]
        for scene_index, scene in enumerate(capture['scenes']):
            count = len(scene['captions'])
            for n in range(1, count + 1):
                boundaries.append(round((preview_duration + (scene_index + n / count) * step) * FPS))
        for cue, (a, b) in enumerate(zip(boundaries, boundaries[1:])):
            assert correlation(reference_rms[a:b], rms[a:b]) > .97, f'{topic}: encoded narration differs in cue {cue}'
    print(f'{topic}: portrait matched in the preview and {len(capture["scenes"])} chapters, '
          f'{preview_duration}s narrated preview, {len(frames)} frames; median mouth change speaking {talking_level:.1f}, '
          f'paused {rest_level:.1f}; audio correlation {score:.2f} at {lag * 1000 // FPS} ms', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ffmpeg')
    parser.add_argument('--compare-recordings', action='store_true')
    parser.add_argument('topics', nargs='*')
    args = parser.parse_args()
    encoder = args.ffmpeg or shutil.which('ffmpeg')
    if not encoder:
        sys.path.insert(0, str(ROOT / 'build/video-tools'))
        import imageio_ffmpeg
        encoder = imageio_ffmpeg.get_ffmpeg_exe()
    catalogue = json.loads((ROOT / 'src/structure.json').read_text(encoding='utf-8'))['topics']
    for topic_id in args.topics or catalogue:
        check_topic(encoder, topic_id, args.compare_recordings)
