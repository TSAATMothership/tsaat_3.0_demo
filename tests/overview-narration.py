"""After rendering, verify each overview scene against its timed British English narration."""
import argparse
from array import array
import hashlib
import json
from pathlib import Path
from statistics import correlation
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from build_overview_videos import FILMS, encoder_path
from guide_voice import LOCALE, VOICE_NAME, narration_metadata

RATE = 8000
WINDOW = RATE // 50


def decode_audio(encoder, path):
    command = [encoder, '-v', 'error', '-xerror', '-i', str(path), '-map', '0:a:0',
               '-ac', '1', '-ar', str(RATE), '-f', 's16le', '-']
    samples = array('h')
    samples.frombytes(subprocess.check_output(command))
    if sys.byteorder != 'little':
        samples.byteswap()
    return samples


def envelope(samples):
    return [(sum(x*x for x in samples[i:i+WINDOW]) / WINDOW) ** .5
            for i in range(0, len(samples)-WINDOW+1, WINDOW)]


def check_film(encoder, name, film):
    folder = ROOT / 'build/overview-narration' / name
    timing = json.loads((folder / 'timing.json').read_text(encoding='utf-8'))
    reference = folder / 'speech.wav'
    assert hashlib.sha256(reference.read_bytes()).hexdigest() == timing['audioSha256']
    audio = decode_audio(encoder, ROOT / 'guide' / film['file'])
    master = decode_audio(encoder, reference)
    assert timing['voice'] == film['narration']['voice'] == VOICE_NAME
    assert timing['locale'] == film['narration']['locale'] == LOCALE
    assert film['narration'] == narration_metadata(len(film['scenes']), reference)
    assert len(master) == round(film['duration'] * RATE)
    assert abs(len(audio)-len(master)) <= RATE // 24, f'{name}: audio and picture length differ'
    cursor = 0
    for scene, original, spoken, length in zip(film['scenes'], FILMS[name]['scenes'],
                                               timing['speech'], timing['sceneDurations'], strict=True):
        assert scene['body'] == original[2] == spoken['text']
        assert scene['start'] == cursor and scene['end'] == cursor + length
        assert 0 <= spoken['spokenStart'] < spoken['spokenEnd'] <= length
        start, end = round(cursor*RATE), round(scene['end']*RATE)
        expected = envelope(master[start:end])
        actual = envelope(audio[start:end])
        assert len(actual) == len(expected)
        assert max(actual) > 300, f'{name} at {cursor}s: silent scene'
        assert correlation(actual, expected) > .98, f'{name} at {cursor}s: narration differs or is out of sync'
        cursor = scene['end']
    assert cursor == film['duration']
    print(f"{name}: {len(film['scenes'])} narrated scenes, {cursor}s")


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ffmpeg', type=Path)
    args = parser.parse_args()
    encoder = encoder_path(args.ffmpeg)
    films = json.loads((ROOT / 'assets/overview-videos.json').read_text(encoding='utf-8'))
    assert set(films) == set(FILMS)
    for name, film in films.items():
        check_film(encoder, name, film)

