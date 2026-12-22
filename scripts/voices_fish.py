"""Record the commander speeches (src/speeches.mjs) with Fish Audio's text-to-speech API, for voice
acting: every line carries a stage direction in brackets ([shouting over the battle, fierce
battle cry], [low, steady, commanding], ...) that Fish's S3 models perform. Each commander is
voiced by one of Fish's own official voices in his language (CAST below); voices are shared only
between commanders who never meet in the same battle.

    set FISH_API_KEY=...                         (from fish.audio, API keys)
    <python> -m pip install msgpack
    <python> scripts/voices_fish.py --only 22-turn,10-turn --out DIR      a few, to compare
    <python> scripts/voices_fish.py                                        everything, into the game
    <python> scripts/voices_fish.py --only 19-foe --reuse DIR                keep a take already made, DIR/19-foe.mp3

--model picks the model (default s3-pro-free, free within fair use; s3-pro is paid per byte).
The English subtitle is spread over each spoken sentence in proportion to its length.
"""
import json
import os
import re
import subprocess
import sys
import urllib.request
from pathlib import Path

import msgpack

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / 'src' / 'voice-manifest.mjs'
SENTENCE = re.compile(r'[^.!?؟]+[.!?؟]*')
# Fish Official voices (fish.audio voice library ids).
VOICES = {
    'Sultan': 'a4cc454c1da84ccd8d809626ce87df77', 'Youssef': 'b26519ebdcd14bec967c020c5aabc927', 'Fahad': 'eec5913dac6b4bdc9920f136e4e5ed78',
    'Karim': '07b797864a1b497b9f5dfed6fbc5fc18', 'Omar': '8522b905c9d047b6b7ecf5f24aa10cb8', 'Noura': '706f61d83985440499ce9c51501153a3',
    'Reza': 'fe5c93fde6f44d65a05aedea38b88837', 'Arash': 'e29dfaf012b9453c9a8d781f8f6696c3', 'Nima': '362d38a091d64b00b68ee8374272ae92',
    'Nikolaos': '0ab9b01e8fe54012bdd03f17961eea97', 'Nikos': '4722c90e8c234a70b36c5a05a15cb5be', 'Giorgos': 'e0236c21db804086b02e0aa74872443e',
    'Mahmoud': 'a450104dab1d4f148101a6686ecf6f1c', 'Dimitris': 'd5bfa117e7394e68b6a37d23e69f3c86',
    # Fish's Emirati "Khalid" (not Sultan, who voices Khalid ibn al-Walid), and Musa, an older Kenyan
    # voice that speaks Qalidurut's Greek with an accent that is not a Roman one.
    'KhalidAE': '4d4e7fe1c3034ce6a36cf0eaec905ac3', 'Musa': 'e65da2cf15a24a73a3722b0a810729ac',
}
CAST = {
    'khalid': 'Sultan', 'captain': 'Omar', 'muthanna': 'Fahad', 'numan': 'Fahad', 'qaqa': 'Karim', 'dirar': 'Karim', 'hudhayfa': 'Karim',
    'amr': 'Youssef', 'abuubayd': 'Youssef', 'shurahbil': 'Youssef', 'hashim': 'Youssef', 'abdallah': 'Mahmoud', 'khawlah': 'Noura',
    'hormozd': 'Reza', 'rostam': 'Reza', 'bahman': 'Arash', 'mardanshah': 'Arash', 'khurrazad': 'Nima',
    'theodore': 'Nikolaos', 'vahan': 'Nikos', 'george': 'Giorgos', 'garrison': 'Giorgos',
    # Phases 6-9: never in a battle with anyone sharing their voice.
    'ahnaf': 'Fahad', 'gregory': 'Nikos', 'mahoe': 'Nima', 'theodoreEgypt': 'Dimitris',
    # Amr and Abdallah speak in back-to-back battles, as do George and the Theodore of Egypt, so each
    # pair now has two voices. The kings of Ghassan and Makuria speak for the first time.
    'jabalah': 'KhalidAE', 'qalidurut': 'Musa',
}
# Stage directions, in brackets, performed by the model: a commander rallying his own men, or
# an enemy commander giving orders.
DIRECTION = {
    'calm': '[low, steady, utterly certain, to the men around him]',
    'determined': '[determined and resolute, rallying his soldiers]',
    'rousing': '[passionate, rousing the troops]',
    'shout': '[shouting over the noise of battle, fierce battle cry]',
    'tell': '[quiet and reflective, an old soldier telling the story by the fire]',
}
FOE = {
    'calm': '[cold, arrogant, contemptuous]',
    'determined': '[proud and commanding]',
    'rousing': '[proud and commanding]',
    'shout': '[furious, barking orders over the battle]',
}
FILTER = ('highpass=f=70,bass=g=3:f=110,acompressor=threshold=-22dB:ratio=3.5:attack=4:release=160:makeup=3,'
          'aecho=0.85:0.45:60|130:0.18|0.09,loudnorm=I=-14:TP=-1.5:LRA=8')


def arg(name, default=None):
    a = sys.argv[1:]
    return a[a.index(name) + 1] if name in a else default


def load():
    js = ("import('./src/speeches.mjs').then((m) => console.log(JSON.stringify({ speakers: m.SPEAKERS, "
          "speeches: { ...m.SPEECHES, road: [...m.INTERLUDES, m.EPILOGUE] } })))")
    return json.loads(subprocess.check_output(['node', '-e', js], cwd=ROOT, text=True, encoding='utf-8'))


def sentences(text):
    return [s.strip() for s in SENTENCE.findall(text.replace('*', '')) if s.strip()]


def acted(sp, foe=False):
    """The line with its stage directions: one at the start, and a shout to close a shouted line."""
    parts = sentences(sp['native'])
    head = (FOE if foe else DIRECTION).get(sp['tone'], DIRECTION['rousing'])
    if sp['tone'] == 'shout' and len(parts) > 1:
        parts[-1] = f'[shouting] {parts[-1]}'
    return f"{head} {' '.join(parts)}"


def tts(text, voice, model, key):
    body = {'text': text, 'format': 'mp3', 'mp3_bitrate': 128, 'normalize': True, 'latency': 'normal',
            'reference_id': voice, 'prosody': {'speed': 0.95, 'volume': 0}}
    req = urllib.request.Request('https://api.fish.audio/v1/tts', data=msgpack.packb(body), method='POST',
                                 headers={'Authorization': f'Bearer {key}', 'Content-Type': 'application/msgpack', 'model': model})
    with urllib.request.urlopen(req, timeout=180) as res:
        return res.read()


def main():
    key = os.environ.get('FISH_API_KEY')
    if not key:
        sys.exit('Set FISH_API_KEY first (fish.audio, API keys).')
    data = load()
    only = set(arg('--only').split(',')) if arg('--only') else None
    model = arg('--model', 's3-pro-free')
    reuse = Path(arg('--reuse')) if arg('--reuse') else None
    out = Path(arg('--out', ROOT / 'assets' / 'voice'))
    write_manifest = out.resolve() == (ROOT / 'assets' / 'voice').resolve()
    manifest = {}
    if MANIFEST.exists():
        m = re.search(r'export const VOICED = (\{[\s\S]*?\});', MANIFEST.read_text(encoding='utf-8'))
        if m:
            manifest = json.loads(m.group(1))
    out.mkdir(parents=True, exist_ok=True)
    for lst in data['speeches'].values():
        for sp in lst:
            if only and sp['id'] not in only:
                continue
            who = data['speakers'][sp['who']]
            voice = CAST[sp['who']]
            mp3 = out / f"{sp['id']}.mp3"
            if reuse and (reuse / f"{sp['id']}.mp3").exists():
                # A take already made and listened to (it went through the same filter).
                mp3.write_bytes((reuse / f"{sp['id']}.mp3").read_bytes())
            else:
                raw = out / f"{sp['id']}.fish.mp3"
                raw.write_bytes(tts(acted(sp, who.get('foe')), VOICES[voice], model, key))
                subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(raw), '-af', FILTER, '-ar', '44100', '-ac', '1', '-b:a', '96k', str(mp3)], check=True)
                raw.unlink()
            dur = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(mp3)], text=True).strip())
            # Subtitle timing: each English sentence over its spoken sentence, by length.
            native = sentences(sp['native'])
            english = sentences(sp['text'])
            if len(native) != len(english):
                native, english = [' '.join(native)], [' '.join(english)]
            total = sum(len(s) for s in native)
            t, words, speak = 0.15, [], dur - 0.4
            for n, e in zip(native, english):
                span = speak * len(n) / total
                ws = e.split()
                words += [round(t + span * k / len(ws), 3) for k in range(len(ws))]
                t += span
            manifest[sp['id']] = {'starts': words, 'dur': round(dur, 3), 'lang': who['lang'], 'engine': f'fish:{model}', 'voice': voice}
            print(f"  {sp['id']:9} {dur:4.1f} s  {voice}")
    if write_manifest:
        MANIFEST.write_text(
            '// Recorded commander lines (written by scripts/voices_fish.py, voices_chatterbox.py, voices_edge.py or\n'
            '// voices.mjs): for each speech id, when each English subtitle word appears, how long the recording\n'
            '// lasts, its language and the engine that made it. A speech without one is shown at a speaking pace.\n'
            f'export const VOICED = {json.dumps(manifest, ensure_ascii=False, indent=2)};\n', encoding='utf-8', newline='\n')
        print('Wrote src/voice-manifest.mjs')


if __name__ == '__main__':
    main()
