"""Record the commander speeches (src/speeches.mjs) in each commander's own language with
Microsoft's neural voices, through the free edge-tts package, then give them weight with ffmpeg
(compression, chest, a little open-air echo).

    python -m pip install edge-tts      (ffmpeg must be on the PATH)
    python scripts/voices_edge.py                 record every speech not yet recorded
    python scripts/voices_edge.py --only 22-turn,6-turn --force
    python scripts/voices_edge.py --dry

Writes assets/voice/<id>.mp3 and src/voice-manifest.mjs, which holds when each English subtitle
word should appear: each spoken sentence is matched to its English sentence, and the English
words are spread across the time its spoken sentence takes.

Note: edge-tts talks to the service behind Microsoft Edge's Read Aloud. Check Microsoft's terms
before publishing the recordings; Azure's own Speech service (with a free tier) offers the
same voices under clear terms, and scripts/voices.mjs records with ElevenLabs instead.
"""
import asyncio
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'voice'
MANIFEST = ROOT / 'src' / 'voice-manifest.mjs'

# Delivery: rate, pitch and volume for each tone.
TONE = {
    'calm': ('-10%', '-8Hz', '+0%'),
    'determined': ('-6%', '-6Hz', '+10%'),
    'rousing': ('-2%', '-4Hz', '+15%'),
    'shout': ('+2%', '-2Hz', '+25%'),
}
# Weight and space: a little low end, presence, firm compression and a short open-air echo.
FILTER = ('highpass=f=70,bass=g=4:f=110,equalizer=f=2800:t=q:w=1.2:g=3,'
          'acompressor=threshold=-22dB:ratio=4:attack=4:release=160:makeup=4,'
          'aecho=0.85:0.45:60|130:0.20|0.10,loudnorm=I=-14:TP=-1.5:LRA=7')

SENTENCE = re.compile(r'[^.!?؟]+[.!?؟]*')
WORD = re.compile(r'\w', re.UNICODE)


def load():
    js = "import('./src/speeches.mjs').then((m) => console.log(JSON.stringify({ speakers: m.SPEAKERS, speeches: m.SPEECHES })))"
    return json.loads(subprocess.check_output(['node', '-e', js], cwd=ROOT, text=True, encoding='utf-8'))


def sentences(text):
    return [s.strip() for s in SENTENCE.findall(text.replace('*', '')) if s.strip()]


async def record(sp, voice, path):
    rate, pitch, volume = TONE.get(sp['tone'], TONE['rousing'])
    tts = edge_tts.Communicate(sp['native'], voice, rate=rate, pitch=pitch, volume=volume, boundary='WordBoundary')
    audio = bytearray()
    words = []
    async for chunk in tts.stream():
        if chunk['type'] == 'audio':
            audio.extend(chunk['data'])
        elif chunk['type'] == 'WordBoundary':
            words.append((chunk['offset'] / 1e7, (chunk['offset'] + chunk['duration']) / 1e7, chunk['text']))
    raw = Path(tempfile.gettempdir()) / f'rf-{sp["id"]}.mp3'
    raw.write_bytes(bytes(audio))
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(raw), '-af', FILTER, '-ar', '44100', '-ac', '1', '-b:a', '96k', str(path)], check=True)
    raw.unlink(missing_ok=True)
    return words


def subtitle_timing(sp, words, dur):
    """When each English word appears: sentence by sentence with the spoken line."""
    native = sentences(sp['native'])
    english = sentences(sp['text'])
    counts = [len([w for w in s.split() if WORD.search(w)]) for s in native]
    starts, i = [], 0
    for c in counts:
        starts.append(words[i][0] if i < len(words) else (starts[-1] if starts else 0))
        i += c
    ends = starts[1:] + [words[-1][1] if words else dur]
    if len(english) != len(native):
        # Not the same number of sentences: spread the whole subtitle over the whole line.
        english, starts, ends = [' '.join(english)], [starts[0] if starts else 0], [ends[-1] if ends else dur]
    out = []
    for s, a, b in zip(english, starts, ends):
        ws = s.split()
        span = max(0.3, b - a)
        out += [round(a + span * k / len(ws), 3) for k in range(len(ws))]
    return out


def main():
    args = sys.argv[1:]
    only = set(args[args.index('--only') + 1].split(',')) if '--only' in args else None
    force = '--force' in args
    data = load()
    manifest = {}
    if MANIFEST.exists():
        m = re.search(r'export const VOICED = (\{[\s\S]*?\});', MANIFEST.read_text(encoding='utf-8'))
        if m:
            manifest = json.loads(m.group(1))
    todo = [sp for lst in data['speeches'].values() for sp in lst
            if (not only or sp['id'] in only) and (force or sp['id'] not in manifest or not (OUT / f"{sp['id']}.mp3").exists())]
    print(f'{len(todo)} speeches to record')
    if '--dry' in args:
        for sp in todo:
            print(f"  {sp['id']:9} {data['speakers'][sp['who']]['tts']:22} {sp['native']}")
        return
    OUT.mkdir(parents=True, exist_ok=True)
    for sp in todo:
        who = data['speakers'][sp['who']]
        path = OUT / f"{sp['id']}.mp3"
        words = asyncio.run(record(sp, who['tts'], path))
        dur = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(path)], text=True).strip())
        manifest[sp['id']] = {'starts': subtitle_timing(sp, words, dur), 'dur': round(dur, 3), 'lang': who['lang']}
        print(f"  {sp['id']:9} {dur:4.1f} s  {who['tts']}")
    roars = manifest.pop('roars', None)
    if roars:
        manifest['roars'] = roars
    MANIFEST.write_text(
        '// Recorded commander lines (written by scripts/voices_edge.py or scripts/voices.mjs): for each\n'
        '// speech id, when each English subtitle word appears, how long the recording lasts and its\n'
        '// language. A speech without an entry is shown at a speaking pace instead, with no voice.\n'
        f'export const VOICED = {json.dumps(manifest, ensure_ascii=False, indent=2)};\n', encoding='utf-8', newline='\n')
    print('Wrote src/voice-manifest.mjs')


if __name__ == '__main__':
    main()
