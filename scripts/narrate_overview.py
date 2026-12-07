"""Speak each Phase 1 film's on-screen explanation with the guide presenter voice."""
import hashlib
import json
from math import ceil
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import wave

from narrate_walkthroughs import ROOT, VOICE_FILTER, speech_bounds

SAMPLE_RATE = 48000
LEAD = .12
TAIL = .35


def overview_narration(section, bodies, base_scene_seconds, fps, encoder):
    """Return the mono soundtrack and the visual hold time for each explanation."""
    folder = ROOT / 'build/overview-narration' / section
    folder.mkdir(parents=True, exist_ok=True)
    speech = folder / 'speech.wav'
    timing = folder / 'timing.json'
    speaker = ROOT / 'scripts/speak_walkthroughs.ps1'
    version = hashlib.sha256(json.dumps([bodies, base_scene_seconds, fps], ensure_ascii=False).encode('utf-8'))
    for source in (speaker, Path(__file__), ROOT / 'scripts/narrate_walkthroughs.py'):
        version.update(source.read_bytes())
    key = version.hexdigest()
    if timing.is_file() and speech.is_file():
        cached = json.loads(timing.read_text(encoding='utf-8'))
        if cached['key'] == key and hashlib.sha256(speech.read_bytes()).hexdigest() == cached['audioSha256']:
            return speech, cached['sceneDurations']

    with TemporaryDirectory(dir=folder) as scratch:
        work = Path(scratch)
        cues = work / 'explanations.json'
        cues.write_text(json.dumps(bodies, ensure_ascii=False), encoding='utf-8')
        subprocess.run(['powershell', '-NoProfile', '-ExecutionPolicy', 'RemoteSigned',
                        '-File', str(speaker), '-OverviewCuesPath', str(cues)], check=True)
        command = [str(encoder), '-hide_banner', '-loglevel', 'error', '-y']
        graph = []
        durations, scenes = [], []
        for index, body in enumerate(bodies):
            clip = work / f'{index}.wav'
            start, end = speech_bounds(clip)
            spoken_end = LEAD + end - start
            # Grow the shot to the full sentence instead of speeding up the speaker.
            duration = max(base_scene_seconds, ceil(spoken_end + TAIL))
            durations.append(duration)
            scenes.append({'text': body, 'spokenStart': LEAD, 'spokenEnd': round(spoken_end, 4)})
            command += ['-i', str(clip)]
            graph.append(f'[{index}:a]atrim=start={start:.6f}:end={end:.6f},asetpts=PTS-STARTPTS,'
                         f'aresample={SAMPLE_RATE},adelay={round(LEAD*1000)},apad,'
                         f'atrim=end_sample={round(duration*SAMPLE_RATE)},asetpts=N/SR/TB[cue{index}]')
        samples = round(sum(durations) * SAMPLE_RATE)
        graph.append(''.join(f'[cue{i}]' for i in range(len(bodies))) +
                     f'concat=n={len(bodies)}:v=0:a=1,{VOICE_FILTER},aresample={SAMPLE_RATE},'
                     f'apad,atrim=end_sample={samples},asetpts=N/SR/TB[voice]')
        completed = work / 'speech.wav'
        subprocess.run(command + ['-filter_complex', ';'.join(graph), '-map', '[voice]', '-ac', '1',
                                  '-ar', str(SAMPLE_RATE), '-c:a', 'pcm_s16le', str(completed)], check=True)
        with wave.open(str(completed), 'rb') as wav:
            if wav.getnframes() != samples or wav.getframerate() != SAMPLE_RATE:
                raise ValueError(f'{section}: soundtrack duration does not match its scenes')
        metadata = work / 'timing.json'
        metadata.write_text(json.dumps({'key': key, 'voice': 'Microsoft Matilda', 'locale': 'en-AU',
                                        'sceneDurations': durations, 'speech': scenes,
                                        'audioSha256': hashlib.sha256(completed.read_bytes()).hexdigest()},
                                       indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
        completed.replace(speech)
        metadata.replace(timing)
    return speech, durations

