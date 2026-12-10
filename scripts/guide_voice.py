"""Generate speech locally with the Australian English Kirra voice from Piper.

Model: DataCraftsmanAustralia/en_AU-librivox-medium (CC BY 4.0), speaker 3
(magdalena, LibriVox), based on Jenny (Dioco). See README for installation.
"""
from functools import lru_cache
import hashlib
import json
from pathlib import Path
import re
import sys
import wave

ROOT = Path(__file__).resolve().parents[1]
MODEL = ROOT / 'build/voice-model/en_AU-librivox-medium.onnx'
CONFIG = MODEL.with_suffix('.onnx.json')
VOICE_NAME = 'Piper Kirra'
MODEL_SHA256 = 'f34849bce64d803d0fe90087766d5d6f2a8215a12edad43e486d77072df7dd41'
CONFIG_SHA256 = 'e0d8d381bf3eedeb7483cfa4ab5333d45284d30822bbc93f39fd10dc2935c1c1'

ACRONYMS = 'CMDB CVE PDF KPI SPI ICT DIIS ATO UTC ID IT IP CSV DPE DSE DSR HICTO OMWOW DSOC SW ARP CI'.split()


def spoken_text(text):
    """Keep the displayed wording while spelling identifiers as a presenter would."""
    text = text.replace('OPORD/01-2019', 'operations order zero one, twenty nineteen')
    text = re.sub(r'\bQ([1-4])\b', r'quarter \1', text)
    text = re.sub(r'\bv(\d+)\.(\d+)\b', r'version \1 point \2', text)
    text = re.sub(r'\b(N?D)(\d+)\b', lambda m: ' '.join(m[1]) + ' ' + m[2], text)
    text = re.sub(r'\b(?:\d{1,3}\.){3}\d{1,3}\b',
                  lambda m: ' dot '.join(' '.join(part) for part in m[0].split('.')), text)
    text = text.replace('TSAAT', 'tee sat').replace('N/A', 'not applicable')
    text = text.replace('SECRET', 'secret').replace('PROTECTED', 'protected')
    # Use the letter name in labels such as "service A" and in initials. A bare
    # A otherwise takes the unstressed vowel of the article (as in "a device").
    text = re.sub(r'\b([Ss]ystems?|[Ss]ervices?|[Nn]etworks?) A\b', r'\1 eigh', text)
    # "Is" is a verb to the phonemizer, and "Ps" can sound like "P S".
    plural_ending = {'B': 'bees', 'D': 'dees', 'E': 'ees', 'F': 'effs', 'I': 'eyes',
                     'O': 'ohs', 'P': 'pees', 'S': 'esses', 'T': 'tees', 'V': 'vees',
                     'W': 'double yous'}
    def initials(match):
        letters = ['eigh' if c == 'A' else c for c in match[1]]
        if match[2]:
            letters[-1] = plural_ending.get(match[1][-1], letters[-1] + 's')
        return ' '.join(letters)
    text = re.sub(r'\b(' + '|'.join(ACRONYMS) + r')(s?)\b',
                  initials, text)
    return text.replace(' / ', ', ').replace('/', ' or ')


@lru_cache(maxsize=1)
def load_voice():
    for path, expected in [(MODEL, MODEL_SHA256), (CONFIG, CONFIG_SHA256)]:
        if not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest() != expected:
            raise RuntimeError(f'Missing or incorrect voice file {path.name}. See the README voice setup.')
    sys.path.insert(0, str(ROOT / 'build/voice-tools'))
    from onnxruntime import InferenceSession, SessionOptions
    from piper import PiperVoice, SynthesisConfig
    from piper.config import PiperConfig

    # Several lesson encoders can share a workstation without oversubscribing its CPU.
    options = SessionOptions()
    options.intra_op_num_threads = 2
    options.inter_op_num_threads = 1
    session = InferenceSession(str(MODEL), sess_options=options, providers=['CPUExecutionProvider'])
    voice = PiperVoice(session=session, config=PiperConfig.from_dict(json.loads(CONFIG.read_text(encoding='utf-8'))))
    return voice, SynthesisConfig(speaker_id=3, length_scale=1.0, volume=.9)


def write_clip(text, path):
    voice, settings = load_voice()
    with wave.open(str(path), 'wb') as stream:
        rate = voice.config.sample_rate
        stream.setparams((1, 2, rate, 0, 'NONE', 'not compressed'))
        for index, chunk in enumerate(voice.synthesize(spoken_text(text), syn_config=settings)):
            if index:
                stream.writeframes(b'\x00\x00' * round(rate * .18))
            stream.writeframes(chunk.audio_int16_bytes)


if __name__ == '__main__':
    import argparse

    parser = argparse.ArgumentParser(description='Write individual narration cues for the video builders.')
    parser.add_argument('--root', type=Path, default=ROOT)
    parser.add_argument('--topic', default='*')
    parser.add_argument('--capture', type=Path)
    parser.add_argument('--overview', type=Path)
    args = parser.parse_args()
    if args.overview:
        for i, text in enumerate(json.loads(args.overview.read_text(encoding='utf-8'))):
            write_clip(text, args.overview.parent / f'{i}.wav')
    else:
        paths = [args.capture] if args.capture else (args.root / 'assets').glob(f'{args.topic}-walkthrough.json')
        previews = json.loads((args.root / 'src/walkthrough-previews.json').read_text(encoding='utf-8'))
        for path in paths:
            capture = json.loads(path.read_text(encoding='utf-8'))
            topic = capture['topic']
            dest = args.root / 'build/narration' / topic
            dest.mkdir(parents=True, exist_ok=True)
            write_clip(previews[topic], dest / 'preview.wav')
            lines = (line for scene in capture['scenes'] for line in scene['captions'])
            for i, line in enumerate(lines):
                write_clip(line, dest / f'{i}.wav')
