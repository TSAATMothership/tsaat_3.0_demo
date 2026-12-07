"""Render timed Australian English speech for the walkthrough soundtrack and presenter."""
from array import array
import json
from math import ceil
from pathlib import Path
import shutil
import subprocess
import sys
import wave

ROOT = Path(__file__).resolve().parents[1]
VOICE_FILTER = 'highpass=f=65,equalizer=f=6200:t=q:w=1.1:g=-1.5,loudnorm=I=-19:LRA=7:TP=-2'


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
    subprocess.run(['powershell', '-NoProfile', '-ExecutionPolicy', 'RemoteSigned',
                    '-File', str(ROOT / 'scripts/speak_walkthroughs.ps1'),
                    '-CapturePath', str(capture_path)], check=True)
    command = [str(ffmpeg), '-v', 'error', '-y']
    filters = []
    labels = []

    def add_clip(clip, start, end, length, speed=1):
        index = len(labels)
        command.extend(['-i', str(clip)])
        labels.append(f'[cue{index}]')
        filters.append(f'[{index}:a]atrim=start={start:.5f}:end={end:.5f},asetpts=PTS-STARTPTS,'
                       f'atempo={speed:.5f},aresample=48000,adelay=120,apad,'
                       f'atrim=end_sample={round(length*48000)},asetpts=N/SR/TB{labels[-1]}')

    preview_clip = folder / 'preview.wav'
    start, end = speech_bounds(preview_clip)
    # Allow the presenter to finish naturally before the scenario is revealed.
    preview_seconds = ceil(end - start + .60)
    add_clip(preview_clip, start, end, preview_seconds)
    index = 0
    for scene in capture['scenes']:
        length = capture['secondsPerStep'] / len(scene['captions'])
        for caption in scene['captions']:
            clip = folder / f'{index}.wav'
            start, end = speech_bounds(clip)
            speed = max(1, (end - start) / (length - 0.24))
            if speed > 1.09:
                raise ValueError(f'Shorten the spoken cue for {topic}: {caption}')
            add_clip(clip, start, end, length, speed)
            index += 1
    samples = round((preview_seconds + capture['secondsPerStep'] * len(capture['scenes'])) * 48000)
    filters.append(''.join(labels) + f'concat=n={len(labels)}:v=0:a=1,{VOICE_FILTER},'
                   f'aresample=48000,apad,atrim=end_sample={samples},asetpts=N/SR/TB[speech]')
    speech = folder / 'speech.wav'
    subprocess.run(command + ['-filter_complex', ';'.join(filters), '-map', '[speech]',
                              '-c:a', 'pcm_s16le', '-ar', '48000', '-ac', '1', str(speech)], check=True)
    return speech, preview_seconds


if __name__ == '__main__':
    # Updating a voice also updates its animated presenter from the same waveform.
    from build_topic_video import render_assets
    sys.path.insert(0, str(ROOT / 'build/video-tools'))
    import imageio_ffmpeg
    encoder = shutil.which('ffmpeg') or imageio_ffmpeg.get_ffmpeg_exe()
    for topic_id in json.loads((ROOT / 'src/structure.json').read_text())['topics']:
        render_assets(topic_id, encoder, reuse_recording=True)

