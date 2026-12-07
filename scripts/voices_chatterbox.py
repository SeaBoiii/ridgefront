"""Record the commander speeches (src/speeches.mjs) with Resemble AI's Chatterbox, the open-source
(MIT) multilingual text-to-speech model, run locally. Each commander's voice is cloned from a
short reference clip in his own language, and every line is performed with Chatterbox's
"exaggeration" control turned up for the battlefield.

Setup (once; Chatterbox wants Python 3.11 and, ideally, an NVIDIA GPU):
    uv venv --python 3.11 %USERPROFILE%/.venvs/chatterbox
    uv pip install --python <venv python> torch==2.6.0 torchaudio==2.6.0 --index-url https://download.pytorch.org/whl/cu124
    uv pip install --python <venv python> chatterbox-tts edge-tts

Run with that environment's Python:
    <venv python> scripts/voices_chatterbox.py --only 22-turn,10-turn --force
    <venv python> scripts/voices_chatterbox.py                  every speech not yet recorded with it
    <venv python> scripts/voices_chatterbox.py --out DIR        write somewhere else (to compare)

Languages Chatterbox does not speak (Persian) are left to scripts/voices_edge.py.
Reference clips are made once with edge-tts into --refs (default: ~/.cache/ridgefront-voice-refs).
Each sentence is recorded on its own and joined with a short breath, so the English subtitle
follows the voice sentence by sentence; timings go to src/voice-manifest.mjs.
"""
import asyncio
import json
import re
import subprocess
import sys
from pathlib import Path

import torch
import torchaudio as ta

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / 'src' / 'voice-manifest.mjs'
SENTENCE = re.compile(r'[^.!?؟]+[.!?؟]*')
# Delivery: Chatterbox's exaggeration (emotion) and cfg weight (lower is slower, steadier).
TONE = {'calm': (0.55, 0.5), 'determined': (0.7, 0.4), 'rousing': (0.85, 0.35), 'shout': (1.05, 0.3)}
BREATH = {'calm': 0.32, 'determined': 0.26, 'rousing': 0.22, 'shout': 0.16}
FILTER = ('highpass=f=70,bass=g=4:f=110,equalizer=f=2800:t=q:w=1.2:g=3,'
          'acompressor=threshold=-22dB:ratio=4:attack=4:release=160:makeup=4,'
          'aecho=0.85:0.45:60|130:0.20|0.10,loudnorm=I=-14:TP=-1.5:LRA=7')
# What each commander's reference clip says: a steady, commanding sentence in his language.
REF_TEXT = {
    'ar': 'نحنُ رجالٌ لا نعرفُ التراجع. هذه الأرضُ تشهدُ على صبرِنا وعزيمتِنا، فاثبتوا في صفوفِكم ولا تهِنوا.',
    'el': 'Στρατιώτες, σήμερα θα κρατήσουμε τη γραμμή. Κανείς δεν θα υποχωρήσει και κανείς δεν θα φοβηθεί.',
    'fa': 'سربازان، امروز صف را نگه می‌داریم. هیچ‌کس عقب نمی‌نشیند و هیچ‌کس نمی‌ترسد.',
}


def arg(name, default=None):
    a = sys.argv[1:]
    return a[a.index(name) + 1] if name in a else default


def load():
    js = "import('./src/speeches.mjs').then((m) => console.log(JSON.stringify({ speakers: m.SPEAKERS, speeches: m.SPEECHES })))"
    return json.loads(subprocess.check_output(['node', '-e', js], cwd=ROOT, text=True, encoding='utf-8'))


def sentences(text):
    return [s.strip() for s in SENTENCE.findall(text.replace('*', '')) if s.strip()]


def reference(who_id, who, refs):
    """A clean reference clip for a speaker, made once with his Microsoft voice."""
    path = refs / f'{who_id}.wav'
    if path.exists():
        return path
    import edge_tts
    refs.mkdir(parents=True, exist_ok=True)
    mp3 = refs / f'{who_id}.mp3'

    async def run():
        await edge_tts.Communicate(REF_TEXT[who['lang']], who['tts'], rate='-8%', pitch='-6Hz').save(str(mp3))
    asyncio.run(run())
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(mp3), '-ar', '24000', '-ac', '1', str(path)], check=True)
    mp3.unlink(missing_ok=True)
    return path


def main():
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS

    data = load()
    only = set(arg('--only').split(',')) if arg('--only') else None
    force = '--force' in sys.argv
    out = Path(arg('--out', ROOT / 'assets' / 'voice'))
    refs = Path(arg('--refs', Path.home() / '.cache' / 'ridgefront-voice-refs'))
    write_manifest = out.resolve() == (ROOT / 'assets' / 'voice').resolve()
    device = 'cuda' if torch.cuda.is_available() else 'cpu'
    print(f'Loading Chatterbox on {device}...')
    model = ChatterboxMultilingualTTS.from_pretrained(device=device)
    langs = set(ChatterboxMultilingualTTS.get_supported_languages())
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
            if who['lang'] not in langs:
                print(f"  {sp['id']:9} skipped: Chatterbox does not speak '{who['lang']}'")
                continue
            if not force and manifest.get(sp['id'], {}).get('engine') == 'chatterbox' and (out / f"{sp['id']}.mp3").exists():
                continue
            ref = reference(sp['who'], who, refs)
            ex, cfg = TONE.get(sp['tone'], TONE['rousing'])
            parts, starts, t = [], [], 0.15
            silence = lambda s: torch.zeros(1, int(model.sr * s))
            parts.append(silence(0.15))
            for s in sentences(sp['native']):
                wav = model.generate(s, language_id=who['lang'], audio_prompt_path=str(ref), exaggeration=ex, cfg_weight=cfg)
                wav = wav.cpu()
                starts.append(t)
                parts.append(wav)
                t += wav.shape[-1] / model.sr
                gap = BREATH.get(sp['tone'], 0.22)
                parts.append(silence(gap))
                t += gap
            raw = out / f"{sp['id']}.wav"
            ta.save(str(raw), torch.cat(parts, dim=-1), model.sr)
            mp3 = out / f"{sp['id']}.mp3"
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(raw), '-af', FILTER, '-ar', '44100', '-ac', '1', '-b:a', '96k', str(mp3)], check=True)
            raw.unlink()
            # English subtitle: each English sentence spread over its spoken sentence.
            english = sentences(sp['text'])
            ends = starts[1:] + [t]
            if len(english) != len(starts):
                english, starts, ends = [' '.join(english)], [starts[0]], [t]
            words = []
            for e, a, b in zip(english, starts, ends):
                ws = e.split()
                words += [round(a + max(0.3, b - a - 0.1) * k / len(ws), 3) for k in range(len(ws))]
            manifest[sp['id']] = {'starts': words, 'dur': round(t, 3), 'lang': who['lang'], 'engine': 'chatterbox'}
            print(f"  {sp['id']:9} {t:4.1f} s")
    if write_manifest:
        roars = manifest.pop('roars', None)
        if roars:
            manifest['roars'] = roars
        MANIFEST.write_text(
            '// Recorded commander lines (written by scripts/voices_chatterbox.py, voices_edge.py or voices.mjs):\n'
            '// for each speech id, when each English subtitle word appears, how long the recording lasts, its\n'
            '// language and the engine that made it. A speech without an entry is shown at a speaking pace.\n'
            f'export const VOICED = {json.dumps(manifest, ensure_ascii=False, indent=2)};\n', encoding='utf-8', newline='\n')
        print('Wrote src/voice-manifest.mjs')


if __name__ == '__main__':
    main()
