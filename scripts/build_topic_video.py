"""Record the actual practice lab and encode one offline topic walkthrough.

Requires installed Playwright + its FFmpeg recorder and an H.264 FFmpeg encoder.
Normal guide builds use the checked-in media without recording dependencies.
Use --reuse-recording to re-encode a verified capture from build/<topic>-recording.
Use --presenter-only to replace the presenter using the published soundtrack and cached visuals.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import wave

from build_guide import ROOT, read_copy
from build_video_audio import BITRATE, checked_audio, verify_legacy_master
from guide_voice import narration_metadata, sha256
from narrate_walkthroughs import build_speech_track
from walkthrough_intro import INTRO_SECONDS, build_intro, build_preview_card
from walkthrough_presenter import PORTRAIT, build_presenter_overlay, presenter_filter

ASSETS = ROOT / 'assets'


def published_presenter_inputs(topic, capture, output, title, chapter_titles, preview_text, ffmpeg):
    manifest = json.loads((ASSETS / f'{topic}-walkthrough.json').read_text(encoding='utf-8'))
    recorded = {**manifest, 'secondsPerStep': manifest.get('recordedSecondsPerStep', manifest['secondsPerStep'])}
    if (any(recorded.get(key) != value for key, value in capture.items())
            or manifest['videoSha256'] != hashlib.sha256(output.read_bytes()).hexdigest()
            or manifest['introTitle'] != title or manifest['preview']['text'] != preview_text
            or manifest['introSeconds'] != INTRO_SECONDS
            or [scene['title'] for scene in capture['scenes']] != chapter_titles):
        raise ValueError('Saved recording, published video or guide text differs. Run a full walkthrough build.')
    speech = ROOT / 'build/narration' / topic / 'speech.wav'
    digest = manifest['narration'].get('masterSha256')
    if digest and sha256(speech) != digest:
        raise ValueError('Cached speech differs from the published walkthrough. Run a full walkthrough build.')
    if not digest:
        verify_legacy_master(ffmpeg, output, speech, manifest['introSeconds'])
    preview_seconds = manifest['preview']['durationSeconds']
    with wave.open(str(speech)) as track:
        body_seconds = preview_seconds + manifest['secondsPerStep'] * len(chapter_titles)
        if (track.getnframes() != body_seconds * track.getframerate()
                or body_seconds + INTRO_SECONDS != manifest['durationSeconds']):
            raise ValueError('Cached speech timing differs from the published walkthrough.')
    return manifest, speech, preview_seconds


def render_assets(topic, ffmpeg, reuse_recording=False, steps=None, presenter_only=False):
    TOPIC = topic
    CAPTURE = ROOT / f'build/{TOPIC}-recording'
    CAPTURE.mkdir(parents=True, exist_ok=True)
    copy = read_copy(ROOT / 'guide/TSAAT-Guide-Text.xlsx')
    topic_details = json.loads((ROOT / 'src/structure.json').read_text())['topics'][TOPIC]
    count = topic_details['n']
    chapter_titles = [copy[f't.{TOPIC}.s{i+1}'] for i in range(count)]
    if not reuse_recording and not presenter_only:
        (CAPTURE / 'titles.json').write_text(json.dumps(chapter_titles), encoding='utf-8')
        env = os.environ.copy()
        local_modules = ROOT / 'build/node_modules'
        if local_modules.exists():
            env['NODE_PATH'] = str(local_modules) + (os.pathsep + env['NODE_PATH'] if env.get('NODE_PATH') else '')
        command = ['node', str(ROOT / 'scripts/record_topic_video.cjs'), TOPIC]
        if steps:
            command += ['--steps=' + steps]
        subprocess.run(command, cwd=ROOT, env=env, check=True)
    capture_path = CAPTURE / 'recording.json'
    capture = json.loads(capture_path.read_text(encoding='utf-8'))
    if reuse_recording and [scene['title'] for scene in capture['scenes']] != chapter_titles:
        raise ValueError(f'{topic}: the workbook chapter titles changed. Record the walkthrough again.')
    digest = hashlib.sha256((ROOT / capture['source']).read_bytes()).hexdigest()
    if capture['sha256'] != digest:
        raise ValueError('Practice app changed after recording. Capture it again before encoding.')
    if capture['pageErrors'] or capture['networkRequests']:
        raise ValueError('Recording did not pass the offline app checks.')
    recorded_seconds = capture['secondsPerStep']
    scenes = capture['scenes']
    group = topic_details['group']
    title = copy[f't.{TOPIC}.title']
    preview_text = json.loads((ROOT / 'src/walkthrough-previews.json').read_text(encoding='utf-8'))[topic]
    intro = CAPTURE / 'introduction.mp4'
    preview_card = CAPTURE / 'preview-card.png'
    output = ROOT / 'guide' / f'{TOPIC}-walkthrough.mp4'
    if presenter_only:
        published, speech, preview_seconds = published_presenter_inputs(topic, capture, output, title, chapter_titles, preview_text, ffmpeg)
        seconds = published['secondsPerStep']
    else:
        build_intro(ffmpeg, intro, title, group, copy[f'ui.{group}'])
        build_preview_card(preview_card, preview_text, group)
        speech, preview_seconds, seconds = build_speech_track(ffmpeg, capture_path)
    body_duration = seconds * len(scenes)
    scenario_start = INTRO_SECONDS + preview_seconds
    presenter = CAPTURE / 'presenter.mov'
    build_presenter_overlay(ffmpeg, speech, presenter)
    command = [str(ffmpeg), '-y', '-loglevel', 'error']
    clips = []
    for step in range(1, len(scenes)+1):
        # When the native app opens a tab, continue the chapter with the actual
        # recording of that window for the time remaining in the same chapter.
        cut = capture.get('tabCuts', {}).get(str(step))
        cut_frames = round((cut or recorded_seconds) * 25 * seconds / recorded_seconds)
        clips.append((CAPTURE / f'step-{step}.webm', cut_frames))
        if cut is not None:
            clips.append((CAPTURE / f'step-{step}-tab.webm', round(seconds * 25) - cut_frames))
    filters = []
    for i, (clip, frames) in enumerate(clips):
        command += ['-i', str(clip)]
        filters.append(f'[{i}:v]setpts=(PTS-STARTPTS)*{seconds}/{recorded_seconds},fps=25:start_time=0,'
                       f'tpad=stop_mode=clone:stop_duration={seconds},trim=end_frame={frames},setpts=N/(25*TB)[v{i}]')
    intro_index = len(clips)
    preview_index = intro_index + 1
    presenter_index = preview_index + 1
    speech_index = presenter_index + 1
    command += ['-i', str(intro), '-loop', '1', '-framerate', '25', '-t', str(preview_seconds),
                '-i', str(preview_card), '-i', str(presenter), '-i', str(output if presenter_only else speech)]
    filters.append(f'[{preview_index}:v]format=yuv420p,setsar=1,setpts=N/(25*TB)[preview]')
    filters.append('[preview]' + ''.join(f'[v{i}]' for i in range(len(clips))) +
                   f'concat=n={len(clips)+1}:v=1:a=0[body]')
    filters.append(presenter_filter('body', f'{presenter_index}:v', 'presented'))
    filters.append(f'[{intro_index}:v]setsar=1,setpts=PTS-STARTPTS[intro]')
    filters.append('[intro][presented]concat=n=2:v=1:a=0[out]')
    if presenter_only:
        audio_args = ['-map', f'{speech_index}:a:0', '-c:a', 'copy']
    else:
        filters.append(f'[{intro_index}:a]aresample=48000,atrim=end_sample={INTRO_SECONDS*48000},asetpts=N/SR/TB[jingle]')
        filters.append(f'[jingle][{speech_index}:a]concat=n=2:v=0:a=1[audio]')
        audio_args = ['-map', '[audio]', '-c:a', 'aac', '-profile:a', 'aac_low',
                      '-b:a', f'{BITRATE}k', '-ac', '1', '-ar', '48000']
    pending = CAPTURE / f'{TOPIC}-walkthrough.mp4'
    command += ['-filter_complex_threads', '2', '-filter_complex', ';'.join(filters), '-map', '[out]',
                *audio_args, '-metadata:s:a:0', 'language=eng',
                '-c:v', 'libx264', '-threads', '2',
                '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(pending)]
    subprocess.run(command, check=True)
    previous_delivery = published.get('audioDelivery', {}) if presenter_only else {}
    delivery = checked_audio(ffmpeg, pending, speech, intro, INTRO_SECONDS,
                             reencode=presenter_only and previous_delivery.get('bitrateKbps') != BITRATE,
                             initial_gain=previous_delivery.get('gainDb', 0.0))
    if presenter_only:
        capture = published
        capture['narration'].setdefault('masterSha256', sha256(speech))
    else:
        poster = CAPTURE / 'title-poster.png'
        subprocess.run([str(ffmpeg), '-y', '-loglevel', 'error', '-ss', '2.8', '-i', str(intro),
                        '-frames:v', '1', str(poster)], check=True)

        def timestamp(value):
            return f'00:{int(value)//60:02d}:{value%60:06.3f}'
        cues = ['WEBVTT', '', f'{timestamp(0)} --> {timestamp(INTRO_SECONDS)}', '[Intro music]', '',
                f'{timestamp(INTRO_SECONDS)} --> {timestamp(scenario_start)}', preview_text, '']
        for i, scene in enumerate(scenes):
            for half, instruction in enumerate(scene['captions']):
                length = seconds / len(scene['captions'])
                start = scenario_start + i*seconds + half*length
                cues += [f'{timestamp(start)} --> {timestamp(start+length)}', f'Step {i+1}. {instruction}', '']
        capture['recordedSecondsPerStep'] = recorded_seconds
        capture['secondsPerStep'] = seconds
        capture['introSeconds'] = INTRO_SECONDS
        capture['introTitle'] = title
        capture['preview'] = {'text': preview_text, 'durationSeconds': preview_seconds}
        capture['durationSeconds'] = scenario_start + body_duration
        capture['captureMethod'] = 'Musical title, narrated walkthrough preview and Playwright screencast of the guide-launched practice lab with a speech-synchronised presenter.'
        capture['narration'] = narration_metadata(1 + sum(len(scene['captions']) for scene in scenes), speech)
        shutil.copyfile(poster, ASSETS / f'{TOPIC}-walkthrough.png')
        (ASSETS / f'{TOPIC}-walkthrough.vtt').write_text('\n'.join(cues), encoding='utf-8')
    capture['audioDelivery'] = delivery
    capture['videoSha256'] = hashlib.sha256(pending.read_bytes()).hexdigest()
    capture['presenterPortraitSha256'] = hashlib.sha256(PORTRAIT.read_bytes()).hexdigest()
    os.replace(pending, output)
    (ASSETS / f'{TOPIC}-walkthrough.json').write_text(json.dumps(capture, indent=2)+'\n', encoding='utf-8')
    print(f'Built actual practice-lab walkthrough ({capture["durationSeconds"]} seconds, {output.stat().st_size:,} bytes).', flush=True)


def main(topic=None):
    parser = argparse.ArgumentParser(description=__doc__)
    if topic is None:
        parser.add_argument('topic')
    parser.add_argument('--ffmpeg', type=Path)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--reuse-recording', action='store_true')
    mode.add_argument('--presenter-only', action='store_true', help='Use the existing lesson, changing only the presenter')
    parser.add_argument('--steps', help='Refresh only these 1-based chapters, e.g. 2,3; requires unchanged verified clips')
    args = parser.parse_args()
    if args.steps and args.presenter_only:
        parser.error('--steps requires a new recording and cannot be used with --presenter-only')
    encoder = args.ffmpeg or shutil.which('ffmpeg')
    if not encoder:
        sys.path.insert(0, str(ROOT / 'build/video-tools'))
        import imageio_ffmpeg
        encoder = imageio_ffmpeg.get_ffmpeg_exe()
    render_assets(topic or args.topic, encoder, args.reuse_recording, args.steps, args.presenter_only)


if __name__ == '__main__':
    main()
