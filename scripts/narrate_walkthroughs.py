"""Render the selected British English voice on the walkthrough and presenter timeline."""
from array import array
import json
from math import ceil
from pathlib import Path
import re
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
import wave

from guide_voice import RATE, write_clip

ROOT = Path(__file__).resolve().parents[1]
KERNEL = 'filter_size=64:filter_type=kaiser:kaiser_beta=12:cutoff=0.97'
PREP = f'aresample=192000:osf=dbl:{KERNEL},highpass=f=50,treble=f=7400:g=-1.0'


def master_speech(ffmpeg, source, output):
    """Match the selected audition's EQ, measured gain, true peak and 48 kHz delivery."""
    command = [str(ffmpeg), '-nostdin', '-hide_banner', '-nostats', '-i', str(source), '-vn']
    scan = subprocess.run(command + ['-af', PREP + ',loudnorm=print_format=json', '-f', 'null', '-'],
                          capture_output=True, text=True, check=True)
    report = json.loads(re.findall(r'\{\s*"input_i".*?\}', scan.stderr, re.S)[-1])
    gain = -18. - float(report['input_i'])
    ceiling = 10 ** (-1.8 / 20)
    chain = (f'{PREP},volume={gain:.4f}dB:precision=double,'
             f'alimiter=limit={ceiling:.6f}:attack=4:release=70:level=0:latency=1,'
             f'aresample=48000:osf=s16:dither_method=triangular:{KERNEL}')
    subprocess.run(command + ['-v', 'error', '-y', '-map_metadata', '-1', '-af', chain,
                              '-ac', '1', '-ar', '48000', '-c:a', 'pcm_s16le', str(output)], check=True)


def speech_bounds(clip):
    """Keep quiet consonants and pauses inside a phrase, trimming only its padded ends."""
    with wave.open(str(clip)) as stream:
        if stream.getsampwidth() != 2 or stream.getnchannels() != 1:
            raise ValueError(f'Expected mono 16-bit speech: {clip}')
        rate = stream.getframerate()
        samples = array('h', stream.readframes(stream.getnframes()))
    window = max(1, rate // 100)
    active = [i for i in range(0, len(samples), window)
              if max(abs(value) for value in samples[i:i+window]) > 64]
    if not active or active[-1] - active[0] < rate * 0.2:
        raise ValueError(f'Empty narration in {clip}')
    start = max(0, active[0] / rate - 0.07)
    end = min(len(samples) / rate, (active[-1] + window) / rate + 0.12)
    return start, end


def build_speech_track(ffmpeg, capture_path):
    """Time the spoken preview and scenarios on one post-intro PCM timeline."""
    capture = json.loads(capture_path.read_text(encoding='utf-8'))
    topic = capture['topic']
    folder = ROOT / 'build/narration' / topic
    folder.mkdir(parents=True, exist_ok=True)
    previews = json.loads((ROOT / 'src/walkthrough-previews.json').read_text(encoding='utf-8'))
    write_clip(previews[topic], folder / 'preview.wav')
    command = [str(ffmpeg), '-v', 'error', '-y']
    filters = []
    labels = []

    def add_clip(clip, start, end, length):
        index = len(labels)
        command.extend(['-i', str(clip)])
        labels.append(f'[cue{index}]')
        filters.append(f'[{index}:a]atrim=start={start:.5f}:end={end:.5f},asetpts=PTS-STARTPTS,'
                       f'adelay=120,apad,atrim=end_sample={round(length*RATE)},'
                       f'asetpts=N/SR/TB{labels[-1]}')

    preview_clip = folder / 'preview.wav'
    start, end = speech_bounds(preview_clip)
    # Allow the presenter to finish naturally before the scenario is revealed.
    preview_seconds = ceil(end - start + .60)
    add_clip(preview_clip, start, end, preview_seconds)
    # Keep the spoken caption and its recorded screen action together. If a
    # technical term takes longer to say, give the picture more time as well.
    seconds = capture['secondsPerStep']
    cues = []
    for scene in capture['scenes']:
        for caption in scene['captions']:
            clip = folder / f'{len(cues)}.wav'
            write_clip(caption, clip)
            start, end = speech_bounds(clip)
            count = len(scene['captions'])
            seconds = max(seconds, ceil((end - start + .40) * count))
            cues.append((clip, start, end, count))
    for clip, start, end, count in cues:
        add_clip(clip, start, end, seconds / count)
    expected_seconds = preview_seconds + seconds * len(capture['scenes'])
    filters.append(''.join(labels) + f'concat=n={len(labels)}:v=0:a=1[speech]')
    speech = folder / 'speech.wav'
    with TemporaryDirectory(dir=folder) as scratch:
        dry, finished = Path(scratch) / 'dry.wav', Path(scratch) / 'speech.wav'
        subprocess.run(command + ['-filter_complex', ';'.join(filters), '-map', '[speech]',
                                  '-c:a', 'pcm_s16le', '-ar', str(RATE), '-ac', '1', str(dry)], check=True)
        master_speech(ffmpeg, dry, finished)
        with wave.open(str(finished), 'rb') as track:
            if track.getnframes() != expected_seconds * 48000 or track.getframerate() != 48000:
                raise ValueError(f'{topic}: mastered speech length differs from the chapter timeline')
        finished.replace(speech)
    return speech, preview_seconds, seconds


if __name__ == '__main__':
    # Updating a voice also updates its animated presenter from the same waveform.
    from build_topic_video import render_assets
    sys.path.insert(0, str(ROOT / 'build/video-tools'))
    import imageio_ffmpeg
    encoder = shutil.which('ffmpeg') or imageio_ffmpeg.get_ffmpeg_exe()
    for topic_id in json.loads((ROOT / 'src/structure.json').read_text())['topics']:
        render_assets(topic_id, encoder, reuse_recording=True)

