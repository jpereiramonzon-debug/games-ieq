/**
 * Sound effects of the Arena: short recorded and synthesised sounds in the public domain (CC0,
 * see public/media/arena/sfx/CREDITS.txt), loaded once when the first fight starts and played on
 * the effects bus of the audio engine. Groups pick a random take and vary the pitch a little, so
 * a string of blows never sounds like the same sample over and over.
 */
import { engine } from '../../audio/engine';

const FILES = [
  'punch1', 'punch2', 'punch3', 'heavy1', 'heavy2', 'heavy3', 'thud', 'block1', 'block2', 'clash', 'blade1', 'blade2',
  'swing1', 'swing2', 'swing3', 'whoosh', 'dodge', 'land', 'ko', 'super', 'boom', 'holy', 'sparkle', 'magic', 'spell',
  'fire', 'flame', 'water', 'quake', 'rock', 'dark', 'dark2', 'shout', 'roar', 'growl', 'lion', 'ice', 'freeze', 'heal',
  'shield', 'dash', 'zap', 'sling', 'splat',
] as const;
type File = (typeof FILES)[number];
const GROUPS = {
  punch: ['punch1', 'punch2', 'punch3'],
  heavy: ['heavy1', 'heavy2', 'heavy3'],
  block: ['block1', 'block2'],
  blade: ['blade1', 'blade2'],
  swing: ['swing1', 'swing2', 'swing3'],
} as const satisfies Record<string, readonly File[]>;
export type Sfx = File | keyof typeof GROUPS | 'trumpet';

const bufs = new Map<string, AudioBuffer>();
let loading: Promise<void> | null = null;

/** Start loading every sound (cheap to call again). */
export function loadSfx() {
  if (loading) return loading;
  const ctx = engine.init();
  loading = Promise.all(
    FILES.map(async (name) => {
      try {
        const res = await fetch(`/media/arena/sfx/${name}.mp3`);
        const data = await res.arrayBuffer();
        bufs.set(name, await new Promise<AudioBuffer>((ok, bad) => ctx.decodeAudioData(data, ok, bad)));
      } catch {
        /* a missing sound just stays silent */
      }
    }),
  ).then(() => {
    bufs.set('trumpet', trumpet(ctx));
  });
  return loading;
}

/** A short brass call (the trumpets of Jericho and of Gideon), made in code. */
function trumpet(ctx: BaseAudioContext): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * 0.9);
  const b = ctx.createBuffer(1, len, sr);
  const d = b.getChannelData(0);
  const notes = [
    [0, 0.16, 392],
    [0.16, 0.9, 523.25],
  ];
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const n = notes.find((q) => t >= q[0] && t < q[1]) ?? notes[1];
    const f = n[2] * (1 + 0.006 * Math.sin(t * 2 * Math.PI * 5.5) * Math.min(1, t * 3));
    ph += f / sr;
    const x = ph % 1;
    // Bright, buzzy tone: a few odd and even harmonics of a sawtooth, with a quick attack.
    let v = 0;
    for (let h = 1; h <= 7; h++) v += Math.sin(2 * Math.PI * x * h) / h ** 1.15;
    const local = t - n[0];
    const env = Math.min(1, local * 40) * (n === notes[0] ? 1 : Math.min(1, (0.9 - t) * 6)) * (0.85 + 0.15 * Math.min(1, local * 4));
    d[i] = Math.tanh(v * 0.9) * env * 0.55;
  }
  return b;
}

let last = new Map<string, number>();
/** Play a sound; pan follows the x position on screen (0..1), level and pitch vary a little. */
export function play(name: Sfx, level = 1, at = 0.5) {
  const pick = name in GROUPS ? GROUPS[name as keyof typeof GROUPS][Math.floor(Math.random() * GROUPS[name as keyof typeof GROUPS].length)] : name;
  const buf = bufs.get(pick);
  if (!buf) return false;
  // The same sound twice within 40 ms would only add loudness.
  const now = performance.now();
  if (now - (last.get(pick) ?? -1e9) < 40) return true;
  last.set(pick, now);
  if (last.size > 64) last = new Map();
  engine.sample(buf, level, 0.95 + Math.random() * 0.1, (at - 0.5) * 0.9);
  return true;
}
