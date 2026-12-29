// Every sound is made here with code: there are no sound files.
import type { Event } from "./sim.ts";
import { settings } from "./settings.ts";

let ac: BaseAudioContext | undefined, fx: GainNode, tune: GainNode, wild: GainNode, noise: AudioBuffer, wind: GainNode, glow: GainNode, drops: GainNode;
const ear = { x: 0, z: 0, half: 14, yaw: 0 }, last = new Map<string, number>(), rnd = (a: number, b: number) => a + Math.random() * (b - a);

export function setup(ctx: BaseAudioContext) {
  ac = ctx; last.clear(); const squash = new DynamicsCompressorNode(ctx, { threshold: -16, ratio: 5 }); const soft = new WaveShaperNode(ctx, { curve: Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.6) * .9) }); squash.connect(new GainNode(ctx, { gain: .6 })).connect(soft).connect(ctx.destination); // rounds off peaks, so many sounds at once never crackle
  fx = new GainNode(ctx); wild = new GainNode(ctx, { gain: 0 }); fx.connect(squash); wild.connect(squash); tune = new GainNode(ctx); tune.connect(squash); beat = 0; due = 0;
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loop = (type: BiquadFilterType, f: number) => { const s = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true }), q = new BiquadFilterNode(ctx, { type, frequency: f, Q: .6 }), g = new GainNode(ctx, { gain: 0 }); s.connect(q).connect(g).connect(wild); s.start(); return g; };
  wind = loop("bandpass", 420); glow = loop("lowpass", 240); drops = loop("bandpass", 2600); volume();
}
/** Browsers only allow sound after a click, a tap or a key. */
export function wake() { if (!ac) setup(new AudioContext()); if (ac instanceof AudioContext && ac.state !== "running") void ac.resume(); }
export function volume() { if (!ac) return; fx.gain.setTargetAtTime((settings.sound / 100) ** 2 * 4, ac.currentTime, .02); tune.gain.setTargetAtTime((settings.music / 100) ** 2 * 2.4, ac.currentTime, .05); }

// ---- two building blocks: a note that slides, and a burst of filtered noise
type Out = { to: AudioNode; at: number };
const shape = (o: Out, vol: number, len: number, soft: number) => { const g = new GainNode(ac!, { gain: 0 }); g.gain.setValueAtTime(0, o.at); g.gain.linearRampToValueAtTime(vol, o.at + soft); g.gain.exponentialRampToValueAtTime(.0008, o.at + Math.max(len, soft + .01)); g.connect(o.to); return g; };
function note(o: Out, wait: number, from: number, to: number, len: number, vol: number, type: OscillatorType = "sine", soft = .004, cut = 0, shiver = 0) {
  o = { ...o, at: o.at + wait }; const s = new OscillatorNode(ac!, { type }), g = shape(o, vol, len, soft); s.frequency.setValueAtTime(from, o.at); s.frequency.exponentialRampToValueAtTime(to, o.at + len);
  let end: AudioNode = s; if (cut) end = end.connect(new BiquadFilterNode(ac!, { type: "lowpass", frequency: cut }));
  if (shiver) { const w = new OscillatorNode(ac!, { type: "triangle", frequency: shiver }), depth = new GainNode(ac!, { gain: .5 }), am = new GainNode(ac!, { gain: .5 }); w.connect(depth).connect(am.gain); w.start(o.at); w.stop(o.at + len); end = end.connect(am); }
  end.connect(g); s.start(o.at); s.stop(o.at + len + .02);
}
function hiss(o: Out, wait: number, from: number, to: number, len: number, vol: number, type: BiquadFilterType = "bandpass", soft = .003, q = .9) {
  o = { ...o, at: o.at + wait }; const s = new AudioBufferSourceNode(ac!, { buffer: noise, loop: true }), f = new BiquadFilterNode(ac!, { type, Q: q }); f.frequency.setValueAtTime(from, o.at); f.frequency.exponentialRampToValueAtTime(to, o.at + len); s.connect(f).connect(shape(o, vol, len, soft)); s.start(o.at, Math.random() * 1.5); s.stop(o.at + len + .02);
}
const drum = (o: Out, w: number, v = .8) => { note(o, w, 130, 52, .28, v); hiss(o, w, 500, 160, .07, v * .5, "lowpass"); };
const bone = (o: Out, w: number, f: number, v = .3) => { note(o, w, f, f * .995, .32, v); note(o, w, f * 3.9, f * 3.8, .07, v * .4); }; // a hollow tap, like bones used as bars
const growl = (o: Out, w: number, p = 1, len = .7, v = .5) => { note(o, w, 105 * p, 62 * p, len, v, "sawtooth", .07, 620 * p, 27); hiss(o, w + .03, 1500 * p, 700 * p, len * .9, v * .28, "bandpass", .1); };
/** The sound of a wide, cold valley: noise that dies away. */
let valley: AudioBuffer | undefined;
/** An old war horn, blown hard. It climbs up to its low note, tears open as it gets louder, trembles, and falls away into the valley. */
function horn(o: Out, w: number, f: number, len: number, v = 1) {
  const c = ac!, at = o.at + w, end = at + len; if (!valley || valley.sampleRate !== c.sampleRate) { valley = c.createBuffer(1, c.sampleRate * 2.8 | 0, c.sampleRate); const d = valley.getChannelData(0); let q = 0; for (let i = 0; i < d.length; i++) { const k = i / d.length; q += (Math.random() * 2 - 1 - q) * (.5 - .4 * k); d[i] = q * (1 - k) ** 3; } }
  const breath = new GainNode(c, { gain: 0 }), tear = new WaveShaperNode(c, { oversample: "2x", curve: Float32Array.from({ length: 1025 }, (_, i) => { const x = i / 512 - 1; return Math.tanh(x * 3.2 + .35 * x * x) * .8; }) }), open = new BiquadFilterNode(c, { type: "lowpass", Q: .9 }), out = new GainNode(c, { gain: .34 * v }), far = new ConvolverNode(c, { buffer: valley }), wet = new GainNode(c, { gain: .55 });
  breath.gain.setValueAtTime(0, at); breath.gain.linearRampToValueAtTime(.35, at + .12); breath.gain.linearRampToValueAtTime(1, at + len * .55); breath.gain.setValueAtTime(1, end - .25); breath.gain.exponentialRampToValueAtTime(.001, end + .3);
  open.frequency.setValueAtTime(160, at); open.frequency.exponentialRampToValueAtTime(520, at + .35); open.frequency.exponentialRampToValueAtTime(1500, at + len * .6); open.frequency.setValueAtTime(1500, end - .25); open.frequency.exponentialRampToValueAtTime(180, end + .3);
  const shake = new OscillatorNode(c, { frequency: 5.2 }), depth = new GainNode(c, { gain: 0 }); depth.gain.setValueAtTime(0, at + len * .4); depth.gain.linearRampToValueAtTime(9, at + len * .75); shake.connect(depth); shake.start(at); shake.stop(end + .35); // the lips tremble at the end of the breath
  for (const [k, vol] of [[1, .5], [1.009, .4], [.993, .4], [.5, .35], [1.5, .1]] as const) { const s = new OscillatorNode(c, { type: "sawtooth" }), q = s.frequency; q.setValueAtTime(f * k * .72, at); q.exponentialRampToValueAtTime(f * k * .97, at + .28); q.exponentialRampToValueAtTime(f * k, at + len * .5); q.setValueAtTime(f * k, end - .2); q.exponentialRampToValueAtTime(f * k * .8, end + .3); depth.connect(s.detune); s.connect(new GainNode(c, { gain: vol })).connect(breath); s.start(at); s.stop(end + .35); }
  let body: AudioNode = breath.connect(tear).connect(open); for (const [hz, gain] of [[230, 7], [560, 6], [1050, 3]] as const) body = body.connect(new BiquadFilterNode(c, { type: "peaking", frequency: hz, Q: 2, gain })); // the hollow of the horn
  body.connect(out).connect(o.to); out.connect(far).connect(wet).connect(o.to); hiss(o, w, 350, 900, len * .8, .06 * v, "bandpass", .2);
}
const chirp = (o: Out, w: number, v = .16) => { note(o, w, 1500, 2500, .07, v); note(o, w + .1, 1900, 1400, .1, v); };

// p is a small random change in pitch, so a repeated sound never gets boring
export const SOUNDS = {
  tap: (o, p) => { note(o, 0, 520 * p, 380 * p, .06, .34, "triangle"); hiss(o, 0, 2400, 1200, .03, .2); }, select: (o, p) => bone(o, 0, 440 * p, .24), order: (o, p) => { bone(o, 0, 330 * p, .16); bone(o, .06, 440 * p, .12); }, no: o => { note(o, 0, 150, 110, .1, .4, "triangle"); note(o, .12, 120, 85, .14, .4, "triangle"); },
  pick: (o, p) => { hiss(o, 0, 3200 * p, 1800, .08, .5); hiss(o, .09, 2600 * p, 1500, .07, .35); }, chop: (o, p) => { note(o, 0, 330 * p, 170 * p, .09, .5, "triangle"); hiss(o, 0, 1700 * p, 700, .05, .4); }, mine: (o, p) => { note(o, 0, 2300 * p, 2100 * p, .11, .1); note(o, 0, 3400 * p, 3250 * p, .07, .05); hiss(o, 0, 3000, 1200, .05, .35); note(o, 0, 210 * p, 110, .06, .35, "triangle"); }, build: (o, p) => { note(o, 0, 250 * p, 150 * p, .08, .5, "triangle"); hiss(o, 0, 900, 400, .05, .3); },
  seed: (o, p) => { bone(o, 0, 880 * p, .07); bone(o, .05, 1175 * p, .06); }, plant: (o, p) => { hiss(o, 0, 700 * p, 240, .16, .5, "lowpass"); bone(o, .12, 523 * p, .1); bone(o, .2, 698 * p, .1); },
  gain: (o, p) => { bone(o, 0, 587 * p, .13); bone(o, .07, 784 * p, .11); }, throw: (o, p) => hiss(o, 0, 600 * p, 2100 * p, .19, .7, "bandpass", .06, 1.4), hit: (o, p) => { note(o, 0, 165 * p, 60, .12, .6); hiss(o, 0, 900 * p, 260, .08, .5, "lowpass"); }, claw: (o, p) => { hiss(o, 0, 4200 * p, 900, .13, .4); note(o, .02, 150 * p, 60, .12, .5); },
  fall: (o, p) => { note(o, 0, 215 * p, 95 * p, .32, .28, "sawtooth", .03, 700); drum(o, .38, .45); }, beast: (o, p) => { growl(o, 0, .85 * p, .8); drum(o, .42, .6); }, crash: o => { for (let i = 0; i < 7; i++) { const w = i * .07 + rnd(0, .05); note(o, w, rnd(180, 420), 110, .09, .3, "triangle"); hiss(o, w, rnd(800, 2200), 400, .09, .3); } drum(o, .1, .8); hiss(o, .1, 900, 200, .8, .3, "lowpass"); }, burn: o => { note(o, 0, 120, 50, .2, .7); hiss(o, 0, 2600, 500, .35, .4); },
  growl: (o, p) => growl(o, 0, p), chirp: o => chirp(o, 0), hatch: o => { for (let i = 0; i < 4; i++) hiss(o, i * .09 + rnd(0, .04), 3600, 2200, .03, .4); chirp(o, .5); chirp(o, .85, .12); }, tame: o => { [294, 349, 440, 587].forEach((f, i) => bone(o, i * .11, f, .24)); chirp(o, .55, .1); }, grow: o => { growl(o, 0, 1.15); [294, 440].forEach((f, i) => bone(o, .3 + i * .12, f, .2)); },
  born: o => { drum(o, 0, .5); drum(o, .13, .4); bone(o, .24, 440, .2); bone(o, .34, 587, .2); }, built: o => { drum(o, 0); drum(o, .16, .6); [294, 392, 440].forEach((f, i) => bone(o, .28 + i * .1, f, .24)); }, safe: o => [392, 440, 587].forEach((f, i) => bone(o, i * .1, f, .26)), stolen: o => { [587, 440, 311].forEach((f, i) => bone(o, i * .12, f, .3)); }, grab: (o, p) => { hiss(o, 0, 900, 2600, .12, .25); bone(o, .08, 494 * p, .18); },
  raid: o => { horn(o, 0, 73.4, 2.3, .85); horn(o, 2.95, 73.4, 3.4); horn(o, 3.35, 110, 2.9, .4); drum(o, 0, .9); drum(o, 2.95, 1); }, // a second horn answers
  hold: (o, p) => { hiss(o, 0, 5200 * p, 3400, .9, .5, "bandpass", .08, 1.2); note(o, .1, 90, 55, .5, .3, "sawtooth", .1, 300); }, howl: (o, p) => { for (const [w, f] of [[0, 1], [.55, 1.19]] as const) { note(o, w, 270 * f * p, 430 * f * p, .5, .16, "triangle", .15); note(o, w + .45, 430 * f * p, 330 * f * p, 1.3, .16, "triangle", .06); } },
  made: o => { for (const w of [0, .16, .32]) { note(o, w, 300, 170, .08, .4, "triangle"); hiss(o, w, 1200, 500, .05, .25); } [392, 523, 659].forEach((f, i) => bone(o, .5 + i * .1, f, .24)); }, mount: (o, p) => { hiss(o, 0, 700 * p, 300, .12, .5, "lowpass"); bone(o, .1, 494 * p, .14); bone(o, .18, 659 * p, .12); },
  win: o => { [0, .2, .4, .5, .6].forEach(w => drum(o, w, .7)); [294, 349, 440, 587, 698, 880].forEach((f, i) => bone(o, .2 + i * .13, f, .3)); }, lose: o => { hiss(o, 0, 3800, 700, 1.6, .4, "bandpass", .05); [440, 349, 294, 220].forEach((f, i) => bone(o, .3 + i * .28, f, .26)); drum(o, 1.5, .6); },
} satisfies Record<string, (o: Out, p: number) => void>;
export type Sound = keyof typeof SOUNDS;

/** Play a sound. With a place on the map, it gets quieter with distance and comes from the left or right. */
export function play(name: Sound, x?: number, z?: number, vol = 1) {
  if (!ac || !settings.sound) return; const now = ac.currentTime; let pan = 0; if (now - (last.get(name) ?? -1) < .06) return;
  if (x !== undefined && z !== undefined) { const far = Math.max(0, Math.hypot(x - ear.x, (z - ear.z) * 1.3) - ear.half); vol *= Math.max(0, 1 - far / 13) ** 2; pan = Math.max(-.7, Math.min(.7, ((x - ear.x) * Math.cos(ear.yaw) - (z - ear.z) * Math.sin(ear.yaw)) / ear.half * .55)); if (vol < .02) return; }
  last.set(name, now); const g = new GainNode(ac, { gain: vol }); g.connect(new StereoPannerNode(ac, { pan })).connect(fx); SOUNDS[name]({ to: g, at: now + .005 }, rnd(.92, 1.08));
}

export function hear(events: Event[]) {
  for (const e of events) {
    if (e.t === "sky") { if (e.text?.includes("wolves")) play("howl"); continue; }
    if (e.t === "stuff") { if (e.team === 0) play("grab", e.x, e.z, .7); continue; } if (e.t === "mount") { if (e.team === 0) play("mount", e.x, e.z); continue; }
    if (e.t === "built" && e.kind === "wall") { play("build", e.x, e.z); continue; } if (e.t === "grow" && e.kind !== "dino") { play("born", e.x, e.z); continue; }
    const own = e.team === 0, beast = e.kind === "dino" || e.kind === "baby";
    if (e.t === "hit") play(e.kind === "fire" ? "burn" : e.by === "dino" && e.species !== "trike" && e.species !== "anky" && e.species !== "para" && e.species !== "boa" && e.species !== "mammoth" && e.species !== "stego" && e.species !== "arthro" ? "claw" : "hit", e.x, e.z, .8); else if (e.t === "die") play(beast ? "beast" : ["hut", "pen", "fire", "tower", "wall", "gate"].includes(e.kind ?? "") ? "crash" : "fall", e.x, e.z);
    else if (e.t === "steal") { if (own) play("grab", e.x, e.z); } else if (e.t === "save") { if (own) play("safe"); } else if (e.t === "gain") { if (own) play("gain", e.x, e.z, .8); } else if (e.t === "seed" || e.t === "plant") { if (own) play(e.t, e.x, e.z, .8); } else if (e.t === "raid") play("raid"); else if (e.t === "beat") play("win"); else if (e.t === "msg") { if (e.text?.startsWith("They")) play("stolen"); } else if (e.t === "hatch" && own) play("hatch"); else play(e.t, e.x, e.z);
  }
}

// ---- music: soft drums and a bone flute, made up as you play. In a raid the drums get fast and the flute stops.
const SCALE = [220, 261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3]; let beat = 0, due = 0, tuneNow: [number, number, number][] = [];
function flute(o: Out, wait: number, f: number, len: number, vol: number) {
  const at = o.at + wait, g = new GainNode(ac!, { gain: 0 }), a = new OscillatorNode(ac!, { type: "sine", frequency: f }), b = new OscillatorNode(ac!, { type: "triangle", frequency: f }), low = new GainNode(ac!, { gain: .22 }), air = new AudioBufferSourceNode(ac!, { buffer: noise, loop: true }), band = new BiquadFilterNode(ac!, { type: "bandpass", frequency: f * 2, Q: 5 }), breath = new GainNode(ac!, { gain: .22 }), sway = new OscillatorNode(ac!, { frequency: 4.8 }), depth = new GainNode(ac!, { gain: 0 });
  a.frequency.setValueAtTime(f * .97, at); a.frequency.linearRampToValueAtTime(f, at + .07); depth.gain.setValueAtTime(0, at + .15); depth.gain.linearRampToValueAtTime(f * .009, at + len * .7); sway.connect(depth); depth.connect(a.frequency); depth.connect(b.frequency);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .07); g.gain.linearRampToValueAtTime(vol * .7, at + len * .75); g.gain.linearRampToValueAtTime(0, at + len + .12); a.connect(g); b.connect(low).connect(g); air.connect(band).connect(breath).connect(g); g.connect(o.to); for (const n of [a, b, sway]) { n.start(at); n.stop(at + len + .15); } air.start(at, Math.random()); air.stop(at + len + .15);
}
/** A short tune of 16 steps: [step, note, length]. It is played, repeated, then changed. */
function compose() { const o: [number, number, number][] = []; let at = 0, n = 2 + (Math.random() * 4 | 0); while (at < 13) { const len = [2, 2, 3, 4][Math.random() * 4 | 0]!; o.push([at, n, len]); at += len + (Math.random() < .25 ? 1 : 0); n = Math.max(0, Math.min(8, n + [-2, -1, -1, 1, 1, 2][Math.random() * 6 | 0]!)); } o[o.length - 1]![1] = Math.random() < .5 ? 0 : 5; return o; }
export function music(on: boolean, raid: boolean, night: number) {
  if (!ac || !settings.music || !on) { due = 0; return; } const now = ac.currentTime; if (due < now) due = now + .08;
  while (due < now + .25) {
    const hot = raid, step = 60 / (hot ? 126 : 76 - night * 8) / 2, k = beat % 16, bar = beat / 16 | 0, o: Out = { to: tune, at: due };
    if (hot) { drum(o, 0, k % 4 === 0 ? .55 : k % 2 ? .16 : .3); if (k % 8 === 6) drum(o, step / 2, .3); if (k % 2) hiss(o, 0, 5200, 3600, .04, .1, "highpass"); if (k === 0) note(o, 0, bar % 2 ? 98 : 110, bar % 2 ? 98 : 110, step * 14, .2, "sawtooth", .2, 420); }
    else {
      if (k === 0) drum(o, 0, .3); if (k === 6 || k === 10) drum(o, 0, .14); if (bar % 2 && k === 14) { drum(o, 0, .12); drum(o, step / 2, .1); } if (k % 4 === 2) hiss(o, 0, 5000, 3800, .05, .035, "highpass");
      if (k === 0 && bar % 2 === 0) { note(o, 0, 110, 110, step * 30, .07, "triangle", .8, 500); note(o, 0, 165, 165, step * 30, .04, "sine", .9); }
      if (bar % 6 === 0 && k === 0) tuneNow = compose(); const part = bar % 6; if (part < 4) for (const [at, n, len] of tuneNow) if (at === k) flute(o, 0, SCALE[part === 3 && at > 7 ? Math.max(0, n - 1) : n]! * (night > .5 ? .5 : 1), len * step * .92, part % 2 ? .1 : .13); // two quiet bars after every four, so it can breathe
      if (part > 3 && [0, 3, 8].includes(k)) bone(o, 0, SCALE[(k + bar * 2) % 6]!, .06);
    }
    due += step; beat++;
  }
}

// ---- nature: wind and birds by day, crickets by night, and a crackling fire you hear when you are near it
let next = 0, bird = 0, cricket = 0, pop = 0;
export function nature(on: boolean, x: number, z: number, half: number, night: number, rain: number, snow: number, fires: { x: number; z: number }[], yaw = 0) {
  Object.assign(ear, { x, z, half, yaw }); if (!ac || ac.currentTime < next) return; const t = ac.currentTime; next = t + .1; wild.gain.setTargetAtTime(on ? (settings.nature / 100) ** 2 * 3 : 0, t, .3); if (!on || !settings.nature) return;
  const near = fires.map(f => Math.max(0, 1 - Math.max(0, Math.hypot(f.x - x, f.z - z) - half * .4) / 14)).reduce((a, b) => Math.max(a, b), 0); drops.gain.setTargetAtTime(rain * .13, t, .4); wind.gain.setTargetAtTime(.05 + snow * .06 + rain * .02 + .035 * Math.sin(t * .31) + .02 * Math.sin(t * .83), t, .5); glow.gain.setTargetAtTime(near * .3, t, .2);
  const o = (pan: number): Out => { const p = new StereoPannerNode(ac!, { pan }); p.connect(wild); return { to: p, at: t + .01 }; };
  if (near > .05 && t > pop) { pop = t + rnd(.05, .45); hiss(o(rnd(-.2, .2)), 0, rnd(1400, 4200), 900, rnd(.012, .04), near * rnd(.1, .5)); }
  if (night < .4 && rain + snow < .3 && t > bird) { bird = t + rnd(2.5, 8); const f = rnd(1700, 3100), q = o(rnd(-.7, .7)), v = rnd(.05, .13); for (let i = 0, n = rnd(2, 6) | 0; i < n; i++) note(q, i * rnd(.11, .16), f * rnd(.9, 1.1), f * rnd(1.1, 1.4), .08, v, "sine", .015); }
  if (night > .5 && rain + snow < .3 && t > cricket) { cricket = t + rnd(.7, 1.6); const q = o(rnd(-.6, .6)), f = rnd(3900, 4400); for (let i = 0; i < 4; i++) note(q, i * .055, f, f, .04, .07 * night, "sine", .01); }
}
