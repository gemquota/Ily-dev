/**
 * Opening audio (Dayne): the dark room's ambient progressive
 * music and synthesized sound effects, plus the Revelation
 * swell choreography. Everything is procedural WebAudio — no
 * samples — on one shared AudioContext so the Intro (dark
 * room → ILY → kaleidoscope → surgery) and the Prism shard
 * chrome (Upgrades) speak through the same graph and the
 * abrupt cut to silence can actually silence everything.
 *
 * The context is created/resumed only from a user gesture
 * (ensureOpeningAudio); appearance tinkles play only when it
 * is already running, never forcing a suspended context.
 *
 * Ambient music: a slow Am9 – Fmaj7 – Cmaj7 – G progression
 * that gains layers with approach progress — sparse low notes
 * in the red-dot prelude, pad chords, bass, plucked arpeggio,
 * then a sparse high melody — brightening through a lowpass
 * as the heart forms. It ducks under the camera swell,
 * thins through the kaleidoscope and hard-cuts to silence
 * with everything else on the white.
 *
 * Swell choreography: a reverse-cymbal noise swell begins as
 * the camera moves over the heart, builds through the ILY
 * hold, rapidly peaks during the kaleidoscope explosion,
 * then abruptly cuts to silence for the white. A quiet pink
 * noise then builds under “I really do”, blending with the
 * low-volume surgery opening audio (heartbeat/ECG in Intro),
 * and a second, subtler reverse swell peaks through the
 * surgery fade; on the cut to surgery both noises stop and
 * only the full-volume surgery audio remains, sounding
 * louder by contrast.
 */

let ctx: AudioContext | null = null;
let whiteBuffer: AudioBuffer | null = null;
let pinkBuffer: AudioBuffer | null = null;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth01 = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

/** Create (or recreate after close) and resume the shared
 *  context. Call from user gestures only. */
export function ensureOpeningAudio(): AudioContext | null {
  try {
    if (!ctx || ctx.state === "closed") {
      ctx = new AudioContext();
      whiteBuffer = null;
      pinkBuffer = null;
      ambient = null;
      swell1 = null;
      swell2 = null;
      pink = null;
      holdNodes = null;
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** The shared context if it exists and is running, else null.
 *  For sounds that must never create a suspended context. */
function runningCtx(): AudioContext | null {
  return ctx && ctx.state === "running" ? ctx : null;
}

function getWhiteBuffer(c: AudioContext): AudioBuffer {
  if (!whiteBuffer) {
    whiteBuffer = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const data = whiteBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return whiteBuffer;
}

/** Pink noise (Paul Kellet's filter approximation), looped. */
function getPinkBuffer(c: AudioContext): AudioBuffer {
  if (!pinkBuffer) {
    pinkBuffer = c.createBuffer(1, c.sampleRate * 4, c.sampleRate);
    const data = pinkBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
  }
  return pinkBuffer;
}

/* ---------- one-shot helpers ---------- */

interface ToneOpts {
  type?: OscillatorType;
  freq: number;
  /** Glide target reached at the end of the note. */
  freqEnd?: number;
  /** Delay from now, seconds. */
  delay?: number;
  dur: number;
  vol: number;
  attack?: number;
  filterFreq?: number;
  destination?: AudioNode;
}

function tone(c: AudioContext, o: ToneOpts): void {
  if (o.vol <= 0.0005) return;
  const at = c.currentTime + (o.delay ?? 0);
  const osc = c.createOscillator();
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(Math.max(20, o.freq), at);
  if (o.freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, o.freqEnd), at + o.dur);
  }
  const gain = c.createGain();
  const attack = o.attack ?? 0.008;
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(o.vol, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0008, at + o.dur);
  let head: AudioNode = osc;
  if (o.filterFreq !== undefined) {
    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = o.filterFreq;
    osc.connect(filter);
    head = filter;
  }
  head.connect(gain).connect(o.destination ?? c.destination);
  osc.start(at);
  osc.stop(at + o.dur + 0.05);
}

interface NoiseOpts {
  delay?: number;
  dur: number;
  vol: number;
  attack?: number;
  filterType?: BiquadFilterType;
  freq: number;
  freqEnd?: number;
  q?: number;
  pinkNoise?: boolean;
}

function noiseBurst(c: AudioContext, o: NoiseOpts): void {
  if (o.vol <= 0.0005) return;
  const at = c.currentTime + (o.delay ?? 0);
  const source = c.createBufferSource();
  source.buffer = o.pinkNoise ? getPinkBuffer(c) : getWhiteBuffer(c);
  source.loop = true;
  const filter = c.createBiquadFilter();
  filter.type = o.filterType ?? "bandpass";
  filter.Q.value = o.q ?? 0.8;
  filter.frequency.setValueAtTime(o.freq, at);
  if (o.freqEnd !== undefined) {
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(30, o.freqEnd), at + o.dur);
  }
  const gain = c.createGain();
  const attack = o.attack ?? 0.01;
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(o.vol, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0008, at + o.dur);
  source.connect(filter).connect(gain).connect(c.destination);
  source.start(at);
  source.stop(at + o.dur + 0.05);
}

/** Per-kind minimum interval so frantic tapping / ripple
 *  crowds cannot stack dozens of identical one-shots. */
const lastPlayedAt = new Map<string, number>();
function throttled(kind: string, minIntervalSec: number): boolean {
  const c = runningCtx();
  if (!c) return true;
  const now = c.currentTime;
  const last = lastPlayedAt.get(kind) ?? -Infinity;
  if (now - last < minIntervalSec) return true;
  lastPlayedAt.set(kind, now);
  return false;
}

export interface SfxOpts {
  /** Dev master volume multiplier. */
  volume?: number;
  /** Overall strength 0..1 where the sound scales. */
  strength?: number;
  delay?: number;
}

/* ---------- dark-room sound effects ---------- */

/**
 * Tapping the dot (or near it): a clear high ping on the dot,
 * pitch shifted down and dulled the further away the tap
 * lands. distance01 is 0 on the dot, 1 at the outer ring.
 */
export function playDotTap(distance01: number, opts: SfxOpts = {}): void {
  const c = runningCtx();
  if (!c || throttled("dotTap", 0.03)) return;
  const d = clamp01(distance01);
  const vol = (opts.volume ?? 1) * (opts.strength ?? 1);
  const freq = 1046 * Math.pow(2, -1.6 * d);
  tone(c, {
    type: "triangle", freq, dur: 0.2, delay: opts.delay,
    vol: 0.1 * (1 - 0.45 * d) * vol,
    filterFreq: 3400 - 2400 * d,
  });
  tone(c, {
    type: "sine", freq: freq * 2, dur: 0.12, delay: opts.delay,
    vol: 0.03 * (1 - d) * vol,
  });
}

/** The ball appearing (first pop-out, and its return after
 *  disappearing): a rising bubble with a sparkle. */
export function playBallAppear(opts: SfxOpts = {}): void {
  const c = runningCtx();
  if (!c) return;
  const vol = (opts.volume ?? 1) * (opts.strength ?? 1);
  tone(c, {
    type: "sine", freq: 300, freqEnd: 740, dur: 0.3,
    delay: opts.delay, vol: 0.075 * vol, attack: 0.02,
  });
  tone(c, {
    type: "sine", freq: 880, dur: 0.22,
    delay: (opts.delay ?? 0) + 0.09, vol: 0.04 * vol,
  });
  tone(c, {
    type: "sine", freq: 1318, dur: 0.3,
    delay: (opts.delay ?? 0) + 0.16, vol: 0.032 * vol,
  });
}

/** The hoops rotating in: two soft bell notes. */
export function playHoopsAppear(opts: SfxOpts = {}): void {
  const c = runningCtx();
  if (!c) return;
  const vol = (opts.volume ?? 1) * (opts.strength ?? 1);
  tone(c, { type: "triangle", freq: 659, dur: 0.5, delay: opts.delay, vol: 0.05 * vol });
  tone(c, {
    type: "triangle", freq: 988, dur: 0.65,
    delay: (opts.delay ?? 0) + 0.12, vol: 0.045 * vol,
  });
}

/** Tapping the ball: a rubbery boing-pluck, distinct from
 *  the dot's ping. */
export function playBallTap(opts: SfxOpts = {}): void {
  const c = runningCtx();
  if (!c || throttled("ballTap", 0.04)) return;
  const vol = (opts.volume ?? 1) * (opts.strength ?? 1);
  const at = c.currentTime + (opts.delay ?? 0);
  const osc = c.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(500, at);
  osc.frequency.exponentialRampToValueAtTime(175, at + 0.07);
  osc.frequency.exponentialRampToValueAtTime(320, at + 0.17);
  const gain = c.createGain();
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(0.13 * vol, at + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0008, at + 0.2);
  osc.connect(gain).connect(c.destination);
  osc.start(at);
  osc.stop(at + 0.24);
  noiseBurst(c, {
    dur: 0.05, vol: 0.02 * vol, delay: opts.delay,
    filterType: "highpass", freq: 2400,
  });
}

/* Holding the ball: a soft wobbling hum for as long as it is
 * held, stopped on release (or any grab clear). */
let holdNodes: {
  oscs: OscillatorNode[]; gain: GainNode; lfo: OscillatorNode;
} | null = null;

export function startBallHold(opts: SfxOpts = {}): void {
  const c = runningCtx();
  if (!c || holdNodes) return;
  const vol = (opts.volume ?? 1) * (opts.strength ?? 1);
  const gain = c.createGain();
  gain.gain.setValueAtTime(0, c.currentTime);
  gain.gain.linearRampToValueAtTime(0.032 * vol, c.currentTime + 0.12);
  gain.connect(c.destination);
  const oscs: OscillatorNode[] = [];
  for (const [freq, type, level] of [
    [196, "sine", 1], [294, "triangle", 0.45],
  ] as [number, OscillatorType, number][]) {
    const osc = c.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const oscGain = c.createGain();
    oscGain.gain.value = level;
    osc.connect(oscGain).connect(gain);
    osc.start();
    oscs.push(osc);
  }
  const lfo = c.createOscillator();
  lfo.frequency.value = 5.2;
  const lfoGain = c.createGain();
  lfoGain.gain.value = 0.011 * vol;
  lfo.connect(lfoGain).connect(gain.gain);
  lfo.start();
  holdNodes = { oscs, gain, lfo };
}

export function stopBallHold(): void {
  const c = ctx;
  if (!c || !holdNodes) return;
  const nodes = holdNodes;
  holdNodes = null;
  const now = c.currentTime;
  nodes.gain.gain.cancelScheduledValues(now);
  nodes.gain.gain.setTargetAtTime(0, now, 0.04);
  for (const osc of [...nodes.oscs, nodes.lfo]) {
    try { osc.stop(now + 0.25); } catch { /* already stopped */ }
  }
}

/** Releasing (throwing) the ball: a whoosh scaled by throw
 *  speed, with a rising pitch underneath. */
export function playBallRelease(speed01: number, opts: SfxOpts = {}): void {
  const c = runningCtx();
  if (!c) return;
  const s = clamp01(speed01);
  const vol = (opts.volume ?? 1) * (opts.strength ?? 1);
  noiseBurst(c, {
    dur: 0.34, vol: (0.035 + 0.085 * s) * vol, delay: opts.delay,
    attack: 0.03, filterType: "bandpass",
    freq: 480, freqEnd: 1500 + 1600 * s, q: 1.1,
  });
  tone(c, {
    type: "sine", freq: 240, freqEnd: 420 + 260 * s, dur: 0.3,
    delay: opts.delay, vol: 0.04 * vol, attack: 0.02,
  });
}

/** The ball going through a hoop: a bright chime arpeggio;
 *  the second hoop rings higher and longer. */
export function playHoopScore(second: boolean, opts: SfxOpts = {}): void {
  const c = runningCtx();
  if (!c) return;
  const vol = (opts.volume ?? 1) * (opts.strength ?? 1);
  const notes = second ? [988, 1175, 1480, 1976] : [784, 988, 1175];
  notes.forEach((freq, i) => {
    tone(c, {
      type: "triangle", freq, dur: 0.55,
      delay: (opts.delay ?? 0) + i * 0.07, vol: 0.075 * vol,
    });
  });
  tone(c, {
    type: "sine", freq: second ? 1976 : 1568, dur: second ? 1.1 : 0.8,
    delay: (opts.delay ?? 0) + notes.length * 0.07, vol: 0.035 * vol,
  });
}

/** The ball disappearing (both hoops scored): a descending
 *  sparkle that vanishes. */
export function playBallDisappear(opts: SfxOpts = {}): void {
  const c = runningCtx();
  if (!c) return;
  const vol = (opts.volume ?? 1) * (opts.strength ?? 1);
  tone(c, {
    type: "sine", freq: 880, freqEnd: 220, dur: 0.62,
    delay: opts.delay, vol: 0.065 * vol, attack: 0.015,
  });
  [1318, 988, 659].forEach((freq, i) => {
    tone(c, {
      type: "sine", freq, dur: 0.3,
      delay: (opts.delay ?? 0) + 0.08 + i * 0.1,
      vol: 0.03 * vol * (1 - i * 0.25),
    });
  });
  noiseBurst(c, {
    dur: 0.55, vol: 0.025 * vol, delay: opts.delay, attack: 0.04,
    filterType: "lowpass", freq: 3200, freqEnd: 500,
  });
}

/** A ripple being released from its hold: a soft expanding
 *  whoosh, fuller the more charge it carries. */
export function playRippleRelease(charge01: number, opts: SfxOpts = {}): void {
  const c = runningCtx();
  if (!c || throttled("rippleRelease", 0.12)) return;
  const charge = clamp01(charge01);
  const vol = (opts.volume ?? 1) * (opts.strength ?? 1);
  noiseBurst(c, {
    dur: 0.5, vol: (0.02 + 0.045 * charge) * vol, delay: opts.delay,
    attack: 0.06, filterType: "lowpass",
    freq: 420, freqEnd: 1300 + 700 * charge,
  });
  tone(c, {
    type: "sine", freq: 175, freqEnd: 255, dur: 0.45,
    delay: opts.delay, vol: (0.018 + 0.02 * charge) * vol, attack: 0.07,
  });
}

/** A ripple colliding with the target: a clear ping at the
 *  centre, brighter with charge. */
export function playRippleCollide(charge01: number, opts: SfxOpts = {}): void {
  const c = runningCtx();
  if (!c || throttled("rippleCollide", 0.09)) return;
  const charge = clamp01(charge01);
  const vol = (opts.volume ?? 1) * (opts.strength ?? 1);
  const freq = 1318 * (1 + 0.3 * charge);
  tone(c, {
    type: "sine", freq, dur: 0.38, delay: opts.delay,
    vol: (0.04 + 0.045 * charge) * vol,
  });
  tone(c, {
    type: "sine", freq: freq * 2, dur: 0.2, delay: opts.delay,
    vol: 0.016 * vol,
  });
}

/**
 * Prism tinkle, appearing: the shard rising among the
 * shimmers announces itself with a soft high tinkle. Plays
 * only on an already-running context (it follows taps, so
 * the context is normally live from the dark room).
 */
export function playPrismAppear(opts: SfxOpts = {}): void {
  const c = runningCtx();
  if (!c) return;
  const vol = (opts.volume ?? 1) * (opts.strength ?? 1);
  [2093, 2637, 3136].forEach((freq, i) => {
    tone(c, {
      type: "sine", freq, dur: 0.55,
      delay: (opts.delay ?? 0) + i * 0.06, vol: 0.032 * vol,
    });
  });
  noiseBurst(c, {
    dur: 0.4, vol: 0.012 * vol, delay: opts.delay, attack: 0.05,
    filterType: "highpass", freq: 6500,
  });
}

/**
 * Prism tinkle, getting it: tapping the shard (the Prism
 * itself or a skill facet) answers with a fuller, brighter
 * cascade than the appearance tinkle — a separate sound.
 * Called from the tap gesture, so it may create/resume.
 */
export function playPrismGet(opts: SfxOpts = {}): void {
  const c = ensureOpeningAudio();
  if (!c) return;
  const vol = (opts.volume ?? 1) * (opts.strength ?? 1);
  const base = (opts.delay ?? 0) + 0.03;
  [1568, 2093, 2637, 3136, 4186].forEach((freq, i) => {
    tone(c, {
      type: "sine", freq, dur: 0.95,
      delay: base + i * 0.055, vol: 0.062 * vol,
    });
    tone(c, {
      type: "triangle", freq: freq / 2, dur: 0.7,
      delay: base + i * 0.055, vol: 0.02 * vol,
    });
  });
  tone(c, {
    type: "sine", freq: 784, dur: 1.2, delay: base,
    vol: 0.045 * vol, attack: 0.02,
  });
  noiseBurst(c, {
    dur: 0.6, vol: 0.028 * vol, delay: base, attack: 0.04,
    filterType: "highpass", freq: 6000, freqEnd: 9000,
  });
}

/** The orb transforming into the heart: a warm chord gliding
 *  up a step as the shape changes, sparkles over it. */
export function playOrbTransform(opts: SfxOpts = {}): void {
  const c = runningCtx();
  if (!c) return;
  const vol = (opts.volume ?? 1) * (opts.strength ?? 1);
  const glide: [number, number][] = [[220, 261.63], [329.63, 392], [440, 523.25]];
  for (const [from, to] of glide) {
    tone(c, {
      type: "triangle", freq: from, freqEnd: to, dur: 2.4,
      delay: opts.delay, vol: 0.04 * vol, attack: 0.7,
      filterFreq: 1600,
    });
  }
  [659, 880, 1046].forEach((freq, i) => {
    tone(c, {
      type: "sine", freq, dur: 0.8,
      delay: (opts.delay ?? 0) + 0.5 + i * 0.45, vol: 0.028 * vol,
      attack: 0.05,
    });
  });
  tone(c, {
    type: "sine", freq: 98, freqEnd: 82, dur: 1.4,
    delay: opts.delay, vol: 0.05 * vol, attack: 0.1,
  });
}

/** The heart laying down: a gentle descending sigh as it
 *  pitches back onto the podium. */
export function playHeartLayDown(opts: SfxOpts = {}): void {
  const c = runningCtx();
  if (!c) return;
  const vol = (opts.volume ?? 1) * (opts.strength ?? 1);
  tone(c, {
    type: "sine", freq: 196, freqEnd: 98, dur: 1.7,
    delay: opts.delay, vol: 0.055 * vol, attack: 0.25,
  });
  tone(c, {
    type: "triangle", freq: 392, freqEnd: 261.63, dur: 1.7,
    delay: opts.delay, vol: 0.022 * vol, attack: 0.3,
    filterFreq: 1200,
  });
  noiseBurst(c, {
    dur: 1.5, vol: 0.016 * vol, delay: opts.delay, attack: 0.3,
    filterType: "lowpass", freq: 800, freqEnd: 300, pinkNoise: true,
  });
}

/** The heart settled flat: a soft thump and one chime. */
export function playHeartSettled(opts: SfxOpts = {}): void {
  const c = runningCtx();
  if (!c) return;
  const vol = (opts.volume ?? 1) * (opts.strength ?? 1);
  tone(c, {
    type: "sine", freq: 76, freqEnd: 52, dur: 0.45,
    delay: opts.delay, vol: 0.11 * vol, attack: 0.012,
  });
  tone(c, {
    type: "sine", freq: 1046, dur: 0.7,
    delay: (opts.delay ?? 0) + 0.05, vol: 0.026 * vol,
  });
}

/* ---------- ambient progressive music ---------- */

interface Chord { root: number; tones: number[] }
const CHORDS: Chord[] = [
  { root: 110, tones: [261.63, 329.63, 493.88] }, // Am9
  { root: 87.31, tones: [220, 261.63, 329.63] }, // Fmaj7
  { root: 130.81, tones: [246.94, 329.63, 392] }, // Cmaj7
  { root: 98, tones: [246.94, 293.66, 392] }, // G
];
const MELODY = [440, 523.25, 587.33, 659.25, 783.99, 880];

interface AmbientNodes {
  gain: GainNode;
  filter: BiquadFilterNode;
  nextStepAt: number;
  step: number;
  lastGain: number;
  lastFilterFreq: number;
}
let ambient: AmbientNodes | null = null;

function ensureAmbient(c: AudioContext): AmbientNodes {
  if (!ambient) {
    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 600;
    filter.Q.value = 0.4;
    const gain = c.createGain();
    gain.gain.value = 0;
    filter.connect(gain).connect(c.destination);
    ambient = {
      gain, filter, nextStepAt: 0, step: 0,
      lastGain: -1, lastFilterFreq: -1,
    };
  }
  return ambient;
}

function scheduleAmbientStep(
  c: AudioContext, nodes: AmbientNodes, step: number,
  at: number, intensity: number, stepDur: number,
): void {
  const chord = CHORDS[Math.floor(step / 16) % CHORDS.length]!;
  const delay = Math.max(0, at - c.currentTime);
  const dest = nodes.filter;
  // Pad chord, one slow swell per chord.
  if (step % 16 === 0 && intensity > 0.04) {
    const padVol = 0.008 + 0.011 * intensity;
    for (const freq of chord.tones) {
      tone(c, {
        type: "triangle", freq, dur: stepDur * 16 + 1.2, delay,
        vol: padVol, attack: 1.9, destination: dest,
      });
      tone(c, {
        type: "sine", freq: freq * 1.003, dur: stepDur * 16 + 1.2,
        delay, vol: padVol * 0.55, attack: 2.3, destination: dest,
      });
    }
  }
  // Bass root: sparse in the prelude, settling to twice a chord.
  if (intensity <= 0.12 ? step % 16 === 0 : step % 8 === 0) {
    tone(c, {
      type: "sine", freq: chord.root, dur: 1.5, delay,
      vol: 0.028 + 0.024 * intensity, attack: 0.04, destination: dest,
    });
  }
  // Prelude pluck: one faint note answering the bass.
  if (intensity <= 0.3 && step % 8 === 4) {
    const freq = chord.tones[step % chord.tones.length]! * 2;
    tone(c, {
      type: "triangle", freq, dur: 0.9, delay,
      vol: 0.014, destination: dest,
    });
  }
  // Plucked arpeggio, denser as progress builds.
  if (intensity > 0.3 && (intensity > 0.55 || step % 2 === 0)) {
    const pattern = [0, 1, 2, 1, 2, 0, 1, 2];
    const toneIndex = pattern[step % pattern.length]!;
    const freq = chord.tones[toneIndex % chord.tones.length]! * 2;
    tone(c, {
      type: "triangle", freq, dur: 0.85, delay,
      vol: 0.013 + 0.011 * intensity, destination: dest,
    });
  }
  // Sparse high melody once the orb is forming.
  if (intensity > 0.62 && step % 4 === 2) {
    const pick = Math.abs(Math.sin(step * 12.9898) * 43758.5453) % 1;
    const freq = MELODY[Math.floor(pick * MELODY.length) % MELODY.length]!;
    tone(c, {
      type: "sine", freq, dur: 1.5, delay,
      vol: 0.02, attack: 0.03, destination: dest,
    });
    tone(c, {
      type: "sine", freq: freq * 2, dur: 0.7, delay,
      vol: 0.006, destination: dest,
    });
  }
}

export type OpeningPhase =
  | "approach" | "ily" | "explode" | "white" | "really"
  | "surgeryFade" | "surgery" | "dying" | "opening"
  | "astral" | "entering";

/**
 * Drive the ambient music from the frame loop. progress01 is
 * overall approach progress (prelude included); intensity and
 * layers follow it. The white phase hard-cuts the bus to
 * silence with everything else.
 */
export function updateAmbientMusic(args: {
  enabled: boolean;
  phase: OpeningPhase;
  progress01: number;
  volume?: number;
  reduced?: boolean;
}): void {
  const c = runningCtx();
  if (!c) return;
  const { phase } = args;
  const intensity = phase === "approach" ? clamp01(args.progress01) : 1;
  const nodes = ensureAmbient(c);
  const now = c.currentTime;

  if (phase === "white") {
    // Abrupt cut to silence.
    if (nodes.lastGain !== 0) {
      nodes.gain.gain.cancelScheduledValues(now);
      nodes.gain.gain.setValueAtTime(nodes.gain.gain.value, now);
      nodes.gain.gain.linearRampToValueAtTime(0, now + 0.01);
      nodes.lastGain = 0;
    }
    return;
  }

  const scale = (args.volume ?? 1) * (args.reduced ? 0.6 : 1);
  const target = !args.enabled ? 0
    : phase === "approach" ? scale * (0.5 + 0.5 * intensity)
    : phase === "ily" ? scale * 0.3
    : phase === "explode" ? scale * 0.04
    : 0;
  if (Math.abs(target - nodes.lastGain) > 0.004) {
    nodes.gain.gain.setTargetAtTime(target, now, phase === "explode" ? 0.12 : 0.5);
    nodes.lastGain = target;
  }
  const filterFreq = 480 + 2300 * intensity;
  if (Math.abs(filterFreq - nodes.lastFilterFreq) > 60) {
    nodes.filter.frequency.setTargetAtTime(filterFreq, now, 0.6);
    nodes.lastFilterFreq = filterFreq;
  }

  if (!args.enabled || (phase !== "approach" && phase !== "ily")) return;
  const stepDur = lerp(0.52, 0.37, intensity);
  if (nodes.nextStepAt < now - 0.4 || nodes.nextStepAt === 0) {
    nodes.nextStepAt = now + 0.06;
  }
  while (nodes.nextStepAt < now + 0.2) {
    scheduleAmbientStep(c, nodes, nodes.step, nodes.nextStepAt, intensity, stepDur);
    nodes.step += 1;
    nodes.nextStepAt += stepDur;
  }
}

/* ---------- reverse-swell choreography ---------- */

interface SwellNodes {
  source: AudioBufferSourceNode;
  band: BiquadFilterNode;
  gain: GainNode;
  partials: OscillatorNode[];
  partialGain: GainNode | null;
  lastGain: number;
  lastFreq: number;
}
let swell1: SwellNodes | null = null;
let swell2: SwellNodes | null = null;
let pink: { source: AudioBufferSourceNode; gain: GainNode; lastGain: number } | null = null;

function makeSwell(c: AudioContext, withPartials: boolean): SwellNodes {
  const source = c.createBufferSource();
  source.buffer = getWhiteBuffer(c);
  source.loop = true;
  const band = c.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 0.7;
  band.frequency.value = 800;
  const high = c.createBiquadFilter();
  high.type = "highpass";
  high.frequency.value = 900;
  const gain = c.createGain();
  gain.gain.value = 0;
  source.connect(band).connect(high).connect(gain).connect(c.destination);
  source.start();
  // Reverse-cymbal metallic shimmer over the noise.
  const partials: OscillatorNode[] = [];
  let partialGain: GainNode | null = null;
  if (withPartials) {
    partialGain = c.createGain();
    partialGain.gain.value = 0;
    partialGain.connect(c.destination);
    for (const freq of [5230, 7410, 9870]) {
      const osc = c.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      const oscGain = c.createGain();
      oscGain.gain.value = 0.33;
      osc.connect(oscGain).connect(partialGain);
      osc.start();
      partials.push(osc);
    }
  }
  return { source, band, gain, partials, partialGain, lastGain: -1, lastFreq: -1 };
}

function driveSwell(
  c: AudioContext, nodes: SwellNodes,
  target: number, freq: number, tc: number,
): void {
  const now = c.currentTime;
  if (Math.abs(target - nodes.lastGain) > 0.0015) {
    nodes.gain.gain.setTargetAtTime(target, now, tc);
    nodes.partialGain?.gain.setTargetAtTime(target * 0.045, now, tc);
    nodes.lastGain = target;
  }
  if (Math.abs(freq - nodes.lastFreq) > 25) {
    nodes.band.frequency.setTargetAtTime(freq, now, 0.09);
    nodes.lastFreq = freq;
  }
}

/** Hard cut: gain to zero in ~8ms, nodes stopped and dropped. */
function cutSwell(nodes: SwellNodes | null): null {
  const c = ctx;
  if (!c || !nodes) return null;
  const now = c.currentTime;
  for (const gain of [nodes.gain, nodes.partialGain]) {
    if (!gain) continue;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + 0.008);
  }
  try { nodes.source.stop(now + 0.05); } catch { /* stopped */ }
  for (const osc of nodes.partials) {
    try { osc.stop(now + 0.05); } catch { /* stopped */ }
  }
  return null;
}

function drivePink(c: AudioContext, target: number): void {
  if (!pink) {
    if (target <= 0) return;
    const source = c.createBufferSource();
    source.buffer = getPinkBuffer(c);
    source.loop = true;
    const low = c.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 950;
    const gain = c.createGain();
    gain.gain.value = 0;
    source.connect(low).connect(gain).connect(c.destination);
    source.start();
    pink = { source, gain, lastGain: -1 };
  }
  if (Math.abs(target - pink.lastGain) > 0.0008) {
    pink.gain.gain.setTargetAtTime(target, c.currentTime, 0.4);
    pink.lastGain = target;
  }
}

function cutPink(): void {
  const c = ctx;
  if (!c || !pink) return;
  const now = c.currentTime;
  pink.gain.gain.cancelScheduledValues(now);
  pink.gain.gain.setValueAtTime(pink.gain.gain.value, now);
  pink.gain.gain.linearRampToValueAtTime(0, now + 0.012);
  try { pink.source.stop(now + 0.06); } catch { /* stopped */ }
  pink = null;
}

/**
 * Drive both reverse swells and the pink noise from the
 * frame loop, keyed to the Intro phase machine:
 *  - ily: swell 1 begins as the camera moves over the heart
 *    and keeps building through the hold;
 *  - explode (kaleidoscope): swell 1 rapidly peaks;
 *  - white: abrupt cut to silence;
 *  - really: quiet pink noise builds under the words;
 *  - surgeryFade: pink continues, subtler swell 2 peaks;
 *  - surgery: pink + swell 2 cut, surgery audio alone.
 */
export function updateRevelationSwell(args: {
  enabled: boolean;
  phase: OpeningPhase;
  phaseT: number;
  cameraSeconds: number;
  explodeSeconds: number;
  reallySeconds: number;
  surgeryFadeSeconds: number;
  volume?: number;
  reduced?: boolean;
}): void {
  const c = runningCtx();
  if (!c) return;
  const { phase, phaseT } = args;
  const scale = (args.enabled ? 1 : 0) * (args.volume ?? 1) *
    (args.reduced ? 0.55 : 1);

  if (phase === "ily" || phase === "explode") {
    swell1 ??= makeSwell(c, true);
    if (phase === "ily") {
      const q = clamp01(phaseT / Math.max(0.1, args.cameraSeconds));
      const holdBuild = clamp01((phaseT - args.cameraSeconds) / 6);
      const target = scale *
        (0.015 + 0.085 * smooth01(q) + 0.04 * holdBuild);
      driveSwell(c, swell1, target, 700 + 2600 * q + 900 * holdBuild, 0.09);
    } else {
      const q = clamp01(phaseT / Math.max(0.1, args.explodeSeconds));
      const target = scale * (0.14 + 0.38 * Math.pow(q, 1.6));
      driveSwell(c, swell1, target, 3300 + 6400 * q, 0.035);
    }
    return;
  }

  if (phase === "white") {
    // Abruptly cuts to silence.
    swell1 = cutSwell(swell1);
    return;
  }

  if (phase === "really" || phase === "surgeryFade") {
    swell1 = cutSwell(swell1);
    if (phase === "really") {
      const q = clamp01(phaseT / Math.max(0.1, args.reallySeconds));
      drivePink(c, scale * (0.003 + 0.009 * q));
    } else {
      const q = clamp01(phaseT / Math.max(0.1, args.surgeryFadeSeconds));
      drivePink(c, scale * (0.012 + 0.008 * q));
      swell2 ??= makeSwell(c, false);
      const target = scale * (0.008 + 0.14 * Math.pow(q, 1.8));
      driveSwell(c, swell2, target, 600 + 3600 * q, 0.06);
    }
    return;
  }

  // approach / surgery / beyond: both swells and pink are
  // gone — surgery hears only its own audio, louder by
  // contrast; a death restart replays the opening clean.
  swell1 = cutSwell(swell1);
  swell2 = cutSwell(swell2);
  cutPink();
}

/** Silence every persistent opening node (unmount). */
export function stopOpeningAudio(): void {
  stopBallHold();
  swell1 = cutSwell(swell1);
  swell2 = cutSwell(swell2);
  cutPink();
  const c = ctx;
  if (c && ambient) {
    ambient.gain.gain.setTargetAtTime(0, c.currentTime, 0.05);
    ambient.lastGain = 0;
  }
}
