// Record the commander speeches (src/speeches.mjs) with ElevenLabs, and the army's answering
// roar. Costs ElevenLabs credit, so it is never run by the build: run it by hand.
//
//   node scripts/voices.mjs --dry          what it would record, and how many characters
//   node scripts/voices.mjs                record every speech not yet recorded
//   node scripts/voices.mjs --only 22-turn,21-start --force
//
// Needs ELEVENLABS_API_KEY in the environment (never in the repository). Writes
// assets/voice/<id>.mp3, assets/voice/roar-<n>.mp3 and src/voice-manifest.mjs (the word
// timings the game shows the words by).
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { SPEAKERS, SPEECHES } from '../src/speeches.mjs';

const ROOT = new URL('../', import.meta.url);
const OUT = new URL('assets/voice/', ROOT);
const MANIFEST = new URL('src/voice-manifest.mjs', ROOT);
const API = 'https://api.elevenlabs.io';
const MODEL = process.env.VOICE_MODEL ?? 'eleven_v3';
// How each line is delivered: ElevenLabs v3 audio tags.
const TONE = { calm: '[calmly]', determined: '[determined]', rousing: '[passionately]', shout: '[shouting]' };

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const force = args.includes('--force');
const onlyAt = args.indexOf('--only');
const only = onlyAt >= 0 ? new Set(args[onlyAt + 1].split(',')) : null;
const key = process.env.ELEVENLABS_API_KEY;

const all = Object.values(SPEECHES).flat().filter((sp) => !only || only.has(sp.id));
const plain = (t) => t.replace(/\*/g, '');
const spoken = (sp) => `${TONE[sp.tone] ?? ''} ${plain(sp.text)}`.trim();

const manifest = (() => {
  if (!existsSync(MANIFEST)) return {};
  const m = readFileSync(MANIFEST, 'utf8').match(/export const VOICED = (\{[\s\S]*?\});/);
  return m ? JSON.parse(m[1]) : {};
})();
const todo = all.filter((sp) => force || !manifest[sp.id] || !existsSync(new URL(`${sp.id}.mp3`, OUT)));
const chars = todo.reduce((a, sp) => a + spoken(sp).length, 0);
console.log(`${todo.length} of ${all.length} speeches to record, ${chars} characters (plus the army roar).`);
if (dry) {
  for (const sp of todo) console.log(`  ${sp.id.padEnd(10)} ${SPEAKERS[sp.who].voice.padEnd(9)} ${spoken(sp)}`);
  process.exit(0);
}
if (!key) {
  console.error('Set ELEVENLABS_API_KEY first.');
  process.exit(1);
}

async function api(path, opts = {}) {
  const res = await fetch(`${API}${path}`, { ...opts, headers: { 'xi-api-key': key, 'content-type': 'application/json', ...(opts.headers ?? {}) } });
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
  return res;
}

// Voices by name, from the account's voice list.
const voices = (await (await api('/v2/voices?page_size=100')).json()).voices;
const voiceId = (name) => {
  const v = voices.find((x) => x.name.trim().toLowerCase().startsWith(name.toLowerCase()));
  if (!v) throw new Error(`No voice named ${name} on this account`);
  return v.voice_id;
};

mkdirSync(OUT, { recursive: true });
for (const sp of todo) {
  const who = SPEAKERS[sp.who];
  const text = spoken(sp);
  const res = await api(`/v1/text-to-speech/${voiceId(who.voice)}/with-timestamps?output_format=mp3_44100_128`, {
    method: 'POST',
    body: JSON.stringify({ text, model_id: MODEL, voice_settings: { stability: 0.35, similarity_boost: 0.8, style: 0.7, use_speaker_boost: true } }),
  });
  const data = await res.json();
  writeFileSync(new URL(`${sp.id}.mp3`, OUT), Buffer.from(data.audio_base64, 'base64'));
  // Word starts: the alignment is per character of what was spoken (the tag first).
  const al = data.alignment ?? data.normalized_alignment;
  const words = plain(sp.text).split(/\s+/).filter(Boolean);
  const offset = text.length - plain(sp.text).length;
  const starts = [];
  let i = offset;
  for (const w of words) {
    while (i < text.length && text[i] === ' ') i++;
    starts.push(Math.round((al?.character_start_times_seconds?.[i] ?? starts.at(-1) ?? 0) * 1000) / 1000);
    i += w.length;
  }
  const dur = al?.character_end_times_seconds?.at(-1) ?? starts.at(-1) + 1;
  manifest[sp.id] = { starts, dur: Math.round(dur * 1000) / 1000 };
  console.log(`  recorded ${sp.id} (${dur.toFixed(1)} s)`);
}

// The army's answer: two takes of a roar.
for (const n of [1, 2]) {
  const file = new URL(`roar-${n}.mp3`, OUT);
  if (existsSync(file) && !force) continue;
  const res = await api('/v1/sound-generation', {
    method: 'POST',
    body: JSON.stringify({ text: 'A large army of hundreds of soldiers roaring a battle cry together in answer to their commander, outdoors in a desert, with war drums, no music', duration_seconds: 3.5, prompt_influence: 0.6 }),
  });
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  console.log(`  recorded roar-${n}`);
}
manifest.roars = 2;

writeFileSync(MANIFEST, `// Recorded commander lines (written by scripts/voices.mjs): for each speech id, when each word
// starts in its recording and how long it lasts. A speech without an entry is shown at a
// speaking pace instead, with no voice. \`roars\` counts the recorded takes of the army's answer.
export const VOICED = ${JSON.stringify(manifest, null, 2)};
`);
console.log('Wrote src/voice-manifest.mjs');
