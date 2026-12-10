"""Upgrade and verify the AAC delivery track without re-rendering the picture.

Run python scripts/build_video_audio.py after the video and speech masters exist.
Use --topic ID or --overview ID to update only selected films.
"""
import argparse
from array import array
import json
import math
from pathlib import Path
import re
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

from guide_voice import ROOT, sha256

BITRATE = 192
PEAK_LIMIT = -1.0


def measure(encoder, movie, gain):
    cmd = [str(encoder), '-nostdin', '-hide_banner', '-nostats', '-xerror', '-i', str(movie),
           '-map', '0:a:0', '-af', 'loudnorm=print_format=json', '-f', 'null', '-']
    output = subprocess.run(cmd, check=True, capture_output=True, text=True).stderr
    levels = json.loads(re.findall(r'\{\s*"input_i".*?\}', output, re.S)[-1])
    peak, loudness = float(levels['input_tp']), float(levels['input_i'])
    if not math.isfinite(peak) or not math.isfinite(loudness):
        raise ValueError(f'{movie.name}: empty or non-finite delivery audio')
    return {'codec': 'AAC-LC', 'bitrateKbps': BITRATE, 'sampleRateHz': 48000,
            'integratedLufs': loudness, 'truePeakDbtp': peak, 'gainDb': gain}


def picture_hash(encoder, movie):
    command = [str(encoder), '-nostdin', '-v', 'error', '-i', str(movie), '-map', '0:v:0',
               '-c:v', 'copy', '-f', 'hash', '-hash', 'sha256', '-']
    return subprocess.check_output(command, text=True).strip()


def verify_legacy_master(encoder, movie, master, intro_seconds):
    """Older manifests lack a PCM digest. Compare their published speech with the cached master."""
    def samples(source, start):
        cmd = [str(encoder), '-nostdin', '-v', 'error', '-xerror', '-ss', str(start), '-i', str(source),
               '-map', '0:a:0', '-ac', '1', '-ar', '8000', '-f', 's16le', '-']
        values = array('h', subprocess.check_output(cmd))
        if sys.byteorder != 'little':
            values.byteswap()
        return values

    published, original = samples(movie, intro_seconds), samples(master, 0)
    if abs(len(published) - len(original)) > 256:
        raise ValueError(f'{movie.name}: cached speech duration differs from the published audio')
    for start in range(0, min(len(original), len(published)), 8000):
        stop = min(start + 8000, len(published), len(original))
        reference = original[start:stop]
        difference = sum((a-b)**2 for a, b in zip(published[start:stop], reference))
        # Allow perceptual codec noise and quiet encoder padding, but require
        # the actual spoken waveform to agree in every one-second window.
        if difference > .08 * sum(b*b for b in reference) + len(reference) * 32**2:
            raise ValueError(f'{movie.name}: cached speech differs from the published audio at {start/8000:g}s')


def checked_audio(encoder, movie, master, intro=None, intro_seconds=0, *, reencode=False, initial_gain=0.0):
    """Measure the encoded MP4; repair only its audio, always from the original sources."""
    gain = 0.0
    if not reencode:
        result = measure(encoder, movie, initial_gain)
        if result['truePeakDbtp'] <= PEAK_LIMIT:
            return result
        gain = round(initial_gain + PEAK_LIMIT - result['truePeakDbtp'] - .35, 2)

    with TemporaryDirectory(dir=movie.parent) as scratch:
        candidate = Path(scratch) / 'encoded.mp4'
        for _ in range(4):
            command = [str(encoder), '-nostdin', '-v', 'error', '-xerror', '-y',
                       '-i', str(movie), '-i', str(master)]
            source = '[1:a:0]'
            filters = []
            if intro is not None:
                command += ['-i', str(intro)]
                filters += [f'[2:a:0]aresample=48000,atrim=end_sample={round(intro_seconds*48000)},asetpts=N/SR/TB[jingle]',
                            '[jingle][1:a:0]concat=n=2:v=0:a=1[program]']
                source = '[program]'
            filters.append(f'{source}volume={gain:.2f}dB:precision=double[audio]')
            command += ['-filter_complex', ';'.join(filters), '-map', '0:v:0', '-map', '[audio]',
                        '-c:v', 'copy', '-c:a', 'aac', '-profile:a', 'aac_low', '-b:a', f'{BITRATE}k',
                        '-ar', '48000', '-ac', '1', '-metadata:s:a:0', 'language=eng',
                        '-movflags', '+faststart', str(candidate)]
            subprocess.run(command, check=True)
            result = measure(encoder, candidate, gain)
            if result['truePeakDbtp'] <= PEAK_LIMIT:
                if picture_hash(encoder, movie) != picture_hash(encoder, candidate):
                    raise ValueError(f'{movie.name}: video packet hash changed during audio remux')
                candidate.replace(movie)
                return result
            gain = round(gain + PEAK_LIMIT - result['truePeakDbtp'] - .35, 2)
    raise ValueError(f'{movie.name}: encoded soundtrack still exceeds {PEAK_LIMIT} dBTP')


def upgrade(encoder, name, overview):
    filename = f'overview-{name}.mp4' if overview else f'{name}-walkthrough.mp4'
    movie = ROOT / 'guide' / filename
    manifest_path = ROOT / 'assets' / ('overview-videos.json' if overview else f'{name}-walkthrough.json')
    manifest = json.loads(manifest_path.read_text(encoding='utf-8'))
    film = manifest[name] if overview else manifest
    hash_key = 'sha256' if overview else 'videoSha256'
    digest = sha256(movie)
    if film[hash_key] != digest:
        raise ValueError(f'{filename}: published movie differs from the manifest')
    master = ROOT / 'build' / ('overview-narration' if overview else 'narration') / name / 'speech.wav'
    master_hash = sha256(master)
    recorded_hash = film['narration'].get('masterSha256')
    if recorded_hash and master_hash != recorded_hash:
        raise ValueError(f'{filename}: speech master differs from the approved narration')
    if not recorded_hash:
        verify_legacy_master(encoder, movie, master, film.get('introSeconds', 0))
    intro = None if overview else ROOT / 'build' / f'{name}-recording' / 'introduction.mp4'
    info = film.get('audioDelivery', {})
    if recorded_hash and info.get('bitrateKbps') == BITRATE:
        verified = measure(encoder, movie, info.get('gainDb', 0.0))
        if verified == info and verified['truePeakDbtp'] <= PEAK_LIMIT:
            print(f'{filename}: verified existing {BITRATE} kb/s delivery ({info["truePeakDbtp"]} dBTP)', flush=True)
            return

    with TemporaryDirectory(dir=ROOT / 'build') as scratch:
        temporary = Path(scratch)
        pending = temporary / filename
        shutil.copyfile(movie, pending)
        info = checked_audio(encoder, pending, master, intro, film.get('introSeconds', 0), reencode=True)
        # Re-read the overview catalog so other completed section updates are preserved.
        latest = json.loads(manifest_path.read_text(encoding='utf-8'))
        updated = latest[name] if overview else latest
        if updated != film or sha256(movie) != digest:
            raise ValueError(f'{filename}: another build changed the film during the audio upgrade')
        updated[hash_key] = sha256(pending)
        updated['narration']['masterSha256'] = master_hash
        updated['audioDelivery'] = info
        if overview:
            updated['bytes'] = pending.stat().st_size
        revised = temporary / 'manifest.json'
        revised.write_text(json.dumps(latest, indent=2) + '\n', encoding='utf-8')
        previous = temporary / 'previous.mp4'
        shutil.copyfile(movie, previous)
        pending.replace(movie)
        try:
            revised.replace(manifest_path)
        except OSError:
            previous.replace(movie)
            raise
    print(f'{filename}: {BITRATE} kb/s, {info["integratedLufs"]} LUFS, {info["truePeakDbtp"]} dBTP', flush=True)


def main():
    topics = json.loads((ROOT / 'src/structure.json').read_text(encoding='utf-8'))['topics']
    overviews = json.loads((ROOT / 'assets/overview-videos.json').read_text(encoding='utf-8'))
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--topic', action='append', choices=topics, default=[])
    parser.add_argument('--overview', action='append', choices=overviews, default=[])
    parser.add_argument('--ffmpeg', type=Path)
    args = parser.parse_args()
    encoder = args.ffmpeg or shutil.which('ffmpeg')
    if not encoder:
        sys.path.insert(0, str(ROOT / 'build/video-tools'))
        import imageio_ffmpeg
        encoder = imageio_ffmpeg.get_ffmpeg_exe()
    everyone = not (args.topic or args.overview)
    for name in (topics if everyone else args.topic):
        upgrade(encoder, name, False)
    for name in (overviews if everyone else args.overview):
        upgrade(encoder, name, True)


if __name__ == '__main__':
    main()
