"""Build the offline HTML guide from its editable Excel workbook and local assets."""
import base64
import html
import hashlib
import json
import posixpath
import re
import tempfile
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
GUIDE = ROOT / "guide"
SRC = ROOT / "src"
NS = {"s": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
ASSETS = ("logo.png", "terrain.svg", "endpoint.svg", "software.svg", "vulnerability.svg")


def strings(node):
    if node is None:
        return ""
    # Concatenate normal or rich inline text, excluding phonetic annotations.
    return "".join(t.text or "" for t in node.findall("s:t", NS) + node.findall("s:r/s:t", NS))


def read_copy(workbook):
    with zipfile.ZipFile(workbook) as book:
        doc = ET.fromstring(book.read("xl/workbook.xml"))
        sheet = next((s for s in doc.findall("s:sheets/s:sheet", NS) if s.get("name") == "Guide text"), None)
        if sheet is None:
            raise ValueError("Missing 'Guide text' worksheet")
        rels = ET.fromstring(book.read("xl/_rels/workbook.xml.rels"))
        def target(rel):
            if rel.get("TargetMode") == "External":
                raise ValueError("Workbook data must be stored inside the XLSX")
            name = rel.attrib["Target"]
            return posixpath.normpath(name.lstrip("/") if name.startswith("/") else "xl/" + name)
        sheet_name = target(next(r for r in rels if r.get("Id") == sheet.attrib["{" + REL + "}id"]))
        shared_rel = next((r for r in rels if r.get("Type", "").endswith("/sharedStrings")), None)
        shared = [strings(si) for si in ET.fromstring(book.read(target(shared_rel)))] if shared_rel is not None else []
        entries = {}
        header = False
        for row in ET.fromstring(book.read(sheet_name)).findall("s:sheetData/s:row", NS):
            cells = {}
            for cell in row.findall("s:c", NS):
                column = re.sub(r"[0-9]", "", cell.attrib["r"])
                value = cell.findtext("s:v", "", NS)
                if cell.get("t") == "s":
                    value = shared[int(value)]
                elif cell.get("t") == "inlineStr":
                    value = strings(cell.find("s:is", NS))
                cells[column] = value
            key, text = cells.get("A", ""), cells.get("C", "")
            if not header:
                header = key == "Key" and text == "Text"
            elif key or text:
                if not key or not text.strip() or key in entries:
                    raise ValueError(f"Invalid or duplicate text key in row {row.get('r')}: {key}")
                entries[key] = text
        if not header:
            raise ValueError("Expected Key in column A and Text in column C")
        return entries


def encode(data):
    return base64.b64encode(data).decode("ascii")


def script_json(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")


def read(path):
    return path.read_text(encoding="utf-8")


def overview_content():
    """Embed the story, posters and captions while keeping MP4s beside the HTML."""
    content = json.loads(read(SRC / "overview-content.json"))
    manifest_path = ROOT / "assets" / "overview-videos.json"
    manifest = json.loads(read(manifest_path))
    for section in content["sections"]:
        if not section.get("video"):
            continue
        recording = manifest[section["id"]]
        filename = f"overview-{section['id']}.mp4"
        if recording["file"] != filename:
            raise ValueError(f"Unexpected overview video filename: {recording['file']}")
        video = GUIDE / filename
        if not video.is_file():
            raise ValueError(f"Missing overview film: {filename}")
        if hashlib.sha256(video.read_bytes()).hexdigest() != recording["sha256"]:
            raise ValueError(f"Overview film differs from its manifest: {filename}")
        scenes = recording['scenes']
        narration = recording.get('narration', {})
        if not scenes or narration.get('cueCount') != len(scenes):
            raise ValueError(f'Rebuild the overview film with narration for every scene: {filename}')
        item = {key: recording[key] for key in ("file", "duration", "label", "scenes", "narration")}
        for key, extension, mime in (("poster", "-poster.jpg", "image/jpeg"), ("captions", ".vtt", "text/vtt")):
            asset = ROOT / "assets" / f"overview-{section['id']}{extension}"
            item[key] = f"data:{mime};base64,{encode(asset.read_bytes())}"
        section["video"] = item
    return content


def build():
    workbook = GUIDE / "TSAAT-Guide-Text.xlsx"
    copy = read_copy(workbook)
    keys = json.loads(read(SRC / "text-keys.json"))
    missing = set(keys) - copy.keys()
    if missing:
        raise ValueError("Required text keys missing: " + ", ".join(sorted(missing)))
    media = {}
    for filename in ASSETS:
        asset = ROOT / "assets" / filename
        mime = "image/png" if asset.suffix == ".png" else "image/svg+xml"
        media[asset.stem] = f"data:{mime};base64,{encode(asset.read_bytes())}"
    media['walkthroughs'] = {}
    presenter_digest = hashlib.sha256((ROOT / 'assets' / 'walkthrough-presenter.png').read_bytes()).hexdigest()
    previews = json.loads(read(SRC / 'walkthrough-previews.json'))
    for topic, details in json.loads(read(SRC / 'structure.json'))['topics'].items():
        metadata = ROOT / 'assets' / f'{topic}-walkthrough.json'
        if not metadata.exists():
            raise ValueError(f'Missing feature walkthrough: {topic}')
        capture = json.loads(read(metadata))
        if capture.get('presenterPortraitSha256') != presenter_digest:
            raise ValueError(f'Rebuild the walkthrough with the current presenter portrait: {topic}')
        if len(capture['scenes']) != details['n']:
            raise ValueError(f'Walkthrough chapter count does not match the guide: {topic}')
        intro = capture.get('introSeconds', 0)
        preview = capture.get('preview')
        if (not preview or not preview.get('text') or preview['text'] != previews.get(topic)
                or preview.get('durationSeconds', 0) <= 0):
            raise ValueError(f'Rebuild the walkthrough with its current narrated preview: {topic}')
        scenario_start = intro + preview['durationSeconds']
        if capture['durationSeconds'] != scenario_start + details['n'] * capture['secondsPerStep']:
            raise ValueError(f'Walkthrough duration differs from its chapter timings: {topic}')
        item = {'duration': capture['durationSeconds'], 'introSeconds': intro,
                'preview': {'start': intro, 'text': preview['text']},
                'transcript': [' '.join(scene['captions']) for scene in capture['scenes']],
                'chapters': [scenario_start + i*capture['secondsPerStep'] for i in range(details['n'])]}
        video = GUIDE / f'{topic}-walkthrough.mp4'
        if not video.is_file():
            raise ValueError(f'Missing companion video: {video.name}')
        if hashlib.sha256(video.read_bytes()).hexdigest() != capture['videoSha256']:
            raise ValueError(f'Feature film differs from its capture manifest: {video.name}')
        item['video'] = video.name
        item['startingScope'] = capture['startingScope']
        for key, extension, mime in (('poster', 'png', 'image/png'), ('captions', 'vtt', 'text/vtt')):
            data = (ROOT / 'assets' / f'{topic}-walkthrough.{extension}').read_bytes()
            item[key] = f'data:{mime};base64,{encode(data)}'
        media['walkthroughs'][topic] = item
    vendor = ROOT / "vendor" / "jszip"
    notice = read(vendor / "LICENSE.markdown").replace("*/", "* /")
    pdf_vendor = ROOT / "vendor" / "pdf-lib"
    pdf_notice = read(pdf_vendor / "LICENSE.md").replace("*/", "* /")
    parts = {
        "TITLE": html.escape(copy["ui.browserTitle"]), "WAIT": html.escape(copy["ui.wait"]),
        "WARN": html.escape(copy["ui.dataWarning"]), "LOGO": media["logo"], "BOOK": encode(workbook.read_bytes()),
        "STRUCTURE": script_json(json.loads(read(SRC / "structure.json"))),
        "REQUIRED": script_json(keys), "MEDIA": script_json(media),
        "OVERVIEW": script_json(overview_content()),
        "PRACTICE": encode((GUIDE / "TSAAT-Practice-Lab.html").read_bytes()),
        "CSS": "\n".join(read(SRC / f) for f in ("guide.css", "examples.css", "training.css", "artwork-effects.css", "step-effects.css", "scope-video.css", "overview.css", "overview-topology.css", "overview-reporting.css", "overview-investigation.css", "overview-layout.css")),
        "JS": "\n".join(read(SRC / f) for f in ("site.js", "overview.js", "overview-investigation.js", "illustrations.js", "artwork-effects.js", "step-effects.js", "scope-video.js", "glossary.js", "training.js", "pdf-content.js", "pdf-guide.js", "interactions.js")),
        "ZIP": ("/* Library distribution notice\n" + notice + "\n*/\n" + read(vendor / "jszip.min.js")).replace("</script", r"<\/script"),
        "PDF": re.sub(r"</script", lambda _: r"<\/script", "/* PDF-lib distribution notice\n" + pdf_notice + "\n*/\n" + read(pdf_vendor / "pdf-lib.min.js"), flags=re.IGNORECASE),
    }
    document = re.sub(r"__([A-Z]+)__", lambda m: parts[m[1]], read(SRC / "template.html"))
    target = GUIDE / "TSAAT-User-Guide.html"
    with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=GUIDE, delete=False) as tmp:
        tmp.write(document)
    try:
        Path(tmp.name).replace(target)
    finally:
        Path(tmp.name).unlink(missing_ok=True)
    print(f"Built {target.name} with {len(copy)} workbook entries.")


if __name__ == "__main__":
    build()

