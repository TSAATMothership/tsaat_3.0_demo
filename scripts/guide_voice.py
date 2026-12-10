"""Generate the selected British English Alice / Heart narration with Kokoro v1.0."""
from functools import lru_cache
import hashlib
from importlib.metadata import version
import json
from pathlib import Path
import re
import sys
import wave

ROOT = Path(__file__).resolve().parents[1]
ENGINE = ROOT / 'build/voice-auditions-engine'
MODEL = ENGINE / 'kokoro-v1.0.onnx'
PROFILES = ENGINE / 'voices-v1.0.bin'
MODEL_SHA256 = '7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5'
PROFILES_SHA256 = 'bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d'
RUNTIME_VERSION = '0.6.1'
VOICE_NAME = 'Kokoro Alice blend'
LOCALE = 'en-GB'
BLEND = {'bf_alice': 0.75, 'af_heart': 0.25}
SPEED = 0.87
SENTENCE_GAP = 0.38
RATE = 24000


def sha256(path):
    digest = hashlib.sha256()
    with path.open('rb') as source:
        for block in iter(lambda: source.read(1024 * 1024), b''):
            digest.update(block)
    return digest.hexdigest()


def narration_metadata(count, master):
    return {'voice': VOICE_NAME, 'locale': LOCALE, 'blend': BLEND, 'speed': SPEED,
            'sentenceGapSeconds': SENTENCE_GAP, 'cueCount': count, 'masterSha256': sha256(master)}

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
    return text.replace(' / ', ', ').replace('/', ' or ').replace('’', "'")


@lru_cache(maxsize=1)
def load_voice():
    for path, expected in [(MODEL, MODEL_SHA256), (PROFILES, PROFILES_SHA256)]:
        if not path.is_file() or sha256(path) != expected:
            raise RuntimeError(f'Missing or incorrect voice file {path.name}. See the README voice setup.')
    sys.path.insert(0, str(ENGINE / 'lib'))
    from kokoro_onnx import Kokoro
    from onnxruntime import InferenceSession, SessionOptions
    if version('kokoro-onnx') != RUNTIME_VERSION:
        raise RuntimeError(f'The selected voice requires kokoro-onnx {RUNTIME_VERSION}.')
    options = SessionOptions()
    options.intra_op_num_threads = 3
    options.inter_op_num_threads = 1
    session = InferenceSession(str(MODEL), sess_options=options, providers=['CPUExecutionProvider'])
    voice = Kokoro.from_session(session, str(PROFILES))
    style = sum(voice.get_voice_style(name) * weight for name, weight in BLEND.items())
    return voice, style


def write_clip(text, path):
    voice, style = load_voice()
    import numpy as np

    # Synthesize complete sentences with their punctuation. Short pauses are
    # added only at sentence boundaries, preserving phrasing inside each one.
    pieces = []
    for sentence in re.split(r'(?<=[.?!])\s+', spoken_text(text).strip()):
        phones = voice.tokenizer.phonemize(sentence, LOCALE.lower())
        audio, rate = voice.create(phones, voice=style, speed=SPEED,
                                   lang=LOCALE.lower(), is_phonemes=True)
        if rate != RATE or not len(audio) or not np.isfinite(audio).all():
            raise ValueError(f'Invalid speech output for {sentence!r}')
        if pieces:
            pieces.append(np.zeros(round(rate * SENTENCE_GAP), dtype=audio.dtype))
        pieces.append(audio)
    audio = np.concatenate(pieces) * .8
    peak = float(np.max(np.abs(audio)))
    if peak < .01:
        raise ValueError(f'Silent speech output for {text!r}')
    if peak > 1:
        audio *= .99 / peak
    with wave.open(str(path), 'wb') as stream:
        stream.setparams((1, 2, RATE, 0, 'NONE', 'not compressed'))
        stream.writeframes(np.rint(audio * 32767).astype('<i2').tobytes())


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
