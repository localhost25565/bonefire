// How bodies move. Every pose is worked out from a few numbers, so moves blend instead of snapping.
import type * as THREE from "three";

export type Work = "pick" | "chop" | "mine" | "build" | "tame" | "fish" | "";
export type Motion = { phase: number; move: number; t: number; id: number; work: Work; busy: number; wind: number; since: number; hold: number; flinch: number; armed: boolean; /** Sitting on a dinosaur. */ ride: number };
export const still = (id = 0): Motion => ({ phase: id, move: 0, t: 0, id, work: "", busy: 0, wind: 0, since: 9, hold: 0, flinch: 0, armed: false, ride: 0 });
type Bones = Record<string, THREE.Object3D>;
const { sin, cos, max, min, floor, PI } = Math, soft = (a: number, b: number, x: number) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (n: number) => { const x = sin(n * 127.1) * 43758.5453; return x - floor(x); };
/** A glance that jumps to a new place now and then, the way animals look around. */
const glance = (t: number, id: number, every: number) => { const k = t / every + hash(id) * 9, i = floor(k); return (hash(i + id) - .5) * 2 + ((hash(i + 1 + id) - .5) * 2 - (hash(i + id) - .5) * 2) * soft(.82, 1, k - i); };
/** Slow lift, fast hit, short rest. 0 is down, 1 is fully lifted. */
export const HIT = .62, swing = (c: number) => c < .5 ? soft(0, .5, c) : c < HIT ? 1 - soft(.5, HIT, c) : 0;
export const beat = (m: Motion) => (m.t * (m.work === "build" ? 1.5 : 1.05) + hash(m.id)) % 1;
const set = (b: THREE.Object3D | undefined, z: number, y = 0, x = 0) => { b?.rotation.set(x, y, z); };

export function posePerson(b: Bones, m: Motion) {
  const w = m.move, f = m.phase, s = sin(f), rest = 1 - w, k = m.busy, breath = sin(m.t * 1.7 + m.id), c = beat(m), up = swing(c);
  let low = 0, lean = 0, twist = 0, nod = 0, aR = 0, aL = 0, eR = 0, eL = 0;
  if (m.work === "fish") { const r = sin(m.t * .9 + m.id), tug = max(0, sin(m.t * .55 + m.id * 2) - .92) * 6; lean = .02; nod = -.12; aR = .35 + r * .05 + tug * .5; aL = .7 + r * .05 + tug * .4; eR = .35; eL = .5; twist = r * .03; }
  if (m.work === "pick") { const r = sin(m.t * 4.2 + m.id); low = 1; lean = -.5; nod = -.2; aR = .95 + r * .4; aL = .95 - r * .4; eR = .35 - r * .3; eL = .35 + r * .3; twist = r * .12; }
  if (m.work === "tame") { low = 1; lean = -.3; nod = .15; aR = 1.25 + sin(m.t * 2) * .08; eR = .1; aL = .5; eL = .7; }
  if (m.work === "chop") { low = .25; lean = -.12 - (1 - up) * .16; twist = -.55 * up + .45 * (1 - up); aR = .75 + up * 1.15; aL = .65 + up * .9; eR = .25 + up * .6; eL = .5 + up * .3; }
  if (m.work === "mine" || m.work === "build") { low = .35 + (1 - up) * .3; lean = .1 * up - .42 * (1 - up); aR = .7 + up * 1.7; aL = .7 + up * (m.work === "mine" ? 1.5 : .1); eR = .15 + up * .8; eL = .5; nod = -.1; }
  const hit = m.since < .5 ? 1 - soft(.08, .5, m.since) : 0, u = soft(0, 1, m.wind), a = Math.max(u, hit), hold = m.hold;
  set(b.hips, -.05 * w - low * k * .1, s * .13 * w, sin(f) * .03 * w); b.hips!.position.y = .95 + (cos(2 * f) * .035 - .035) * w - low * k * .2 - u * .05 + breath * .004 * rest; b.hips!.position.x = u * -.08 + hit * .22;
  set(b.body, breath * .015 * rest - .09 * w + lean * k + u * .14 - hit * .32 + m.flinch * .35, -s * .26 * w + twist * k - u * .6 + hit * .5); set(b.head, .06 * w + nod * k - lean * k * .35 - u * .1 + hit * .2, glance(m.t, m.id, 3.1) * .55 * rest * (1 - k) * (1 - a) + s * .1 * w - (twist * k - u * .6 + hit * .5) * .7);
  for (const [n, g] of [["R", 1], ["L", -1]] as const) { const q = sin(f + (g < 0 ? PI : 0)), v = cos(f + (g < 0 ? PI : 0)); set(b["leg" + n], (.46 * q + .08) * w + low * k * (.95 + g * .1) + (g > 0 ? -.35 : .35) * a * (1 - w)); set(b["shin" + n], -(.12 + .85 * max(0, v)) * w - low * k * 1.55 - (.12 + (g > 0 ? .15 : .25)) * a * (1 - w)); }
  const free = 1 - max(k, hold), carryR = m.armed ? .45 : 1;
  set(b.armR, (-s * .6 * w * carryR) * free + aR * k + hold * .75 * (1 - k) + (m.armed ? -1.25 * u + 1.35 * hit : 1.9 * u + .75 * hit), 0, breath * .02 * rest); set(b.foreR, (m.armed ? .1 : .5) * w * free + (m.armed ? 0 : .12) * rest * free + eR * k + hold * .55 * (1 - k) + (m.armed ? -.25 * u + .2 * hit : .6 * u));
  set(b.armL, (s * .6 * w) * free + aL * k + hold * .75 * (1 - k) + u * .9 - hit * .5); set(b.foreL, .55 * w * free + .12 * rest * free + eL * k + hold * .55 * (1 - k) + u * .3);
  if (m.ride) { for (const [n, g] of [["R", 1], ["L", -1]] as const) { set(b["leg" + n], 1.05, 0, -g * .62); set(b["shin" + n], -1.15 + sin(f * 2) * .05 * w); } b.body!.rotation.z -= .06 + sin(f * 2) * .03 * w; if (!u && !hit) { set(b.armL, .75 + sin(f * 2) * .05 * w); set(b.foreL, .5); } }
  if (b.axe) b.axe.scale.setScalar(max(.001, 1 - max(hold, m.work === "pick" || m.work === "tame" ? k : 0))); // hands free for berries, eggs and babies
  if (b.spear) { const gone = m.since < .5; b.spear.scale.setScalar(gone ? .001 : soft(.5, .7, m.since) || .001); const total = b.armR!.rotation.z + b.foreR!.rotation.z; b.spear.rotation.z = -total + (-1.5 * u) - .22 * w * (1 - u) + lean * k * .4; }
}

export function poseRaptor(b: Bones, m: Motion) {
  const w = m.move, f = m.phase, s = sin(f), rest = 1 - w, t = m.t + m.id * 3.7, breath = sin(t * 1.5), hit = m.since < .55 ? 1 - soft(.12, .55, m.since) : 0, leap = m.since < .3 ? sin(m.since / .3 * PI) : 0, u = soft(0, 1, m.wind), dip = rest * soft(.75, .95, sin(t * .37)) * (1 - max(u, hit)), look = glance(m.t, m.id, 1.9) * .75 * rest * (1 - max(u, hit)), flare = u * .5 + hit;
  b.hips!.position.set(-.25 * u + .75 * hit, 1.2 + (cos(2 * f) * .05 - .04) * w - .2 * u + .38 * leap + breath * .01 * rest, 0); set(b.hips, .05 * u - .1 * hit + .2 * leap - .03 * w, s * .07 * w, s * .05 * w);
  set(b.body, breath * .012 * rest + .1 * u - .1 * hit - dip * .12 + m.flinch * .2, -s * .1 * w); set(b.neck, -.22 * w + sin(2 * f + .6) * .06 * w + .5 * u - .75 * hit - dip * .75 + m.flinch * .35, look * .45); set(b.head, .24 * w - sin(2 * f + .6) * .05 * w - .5 * u + .55 * hit + dip * .15, look * .7, glance(m.t, m.id + 5, 2.3) * .22 * rest);
  set(b.tail1, .04 * w - breath * .02 - .12 * u + .16 * hit + dip * .08, sin(f - .7) * .13 * w + sin(t * .8) * .1 * rest); set(b.tail2, sin(2 * f - 1) * .05 * w - .1 * u + .1 * hit, sin(f - 1.6) * .2 * w + sin(t * .8 - .9) * .17 * rest);
  for (const [n, g] of [["R", 1], ["L", -1]] as const) { const q = sin(f + (g < 0 ? PI : 0)), v = max(0, cos(f + (g < 0 ? PI : 0))), air = max(leap, hit * .4); set(b["leg" + n], .58 * q * w + .3 * u + air * (.75 + g * .15)); set(b["shin" + n], (-.1 - .75 * v) * w - .6 * u - air * .35); set(b["foot" + n], (.1 + .95 * v + .25 * max(0, -q)) * w + .35 * u - air * .5); set(b["wing" + n], -.15 * w + breath * .02 + flare * .35, g * -flare * .55, g * -(flare * .75 + .05 * w)); }
}

/** The snake at rest: how much each joint bends, so the body lies in rings that fit inside each other. */
const RING = 1.55, RINGS = (() => { const o = [0]; let r = RING; for (let i = 1; i <= 15; i++) { const a = .56 / r; o.push(a); r = max(.42, r - .8 * a / (2 * PI)); } return o; })();
/** A snake is one long chain. Moving, it follows the path its head took, with a wave on top. `past` tells which way it faced that far back. Resting, it lies in a coil with its head up, and it strikes from there. */
export function poseSnake(b: Bones, m: Motion, past: (back: number) => number = () => 0) {
  const w = m.move, f = m.phase, rest = 1 - w, t = m.t + m.id * 2.3, breath = sin(t * .9), hit = m.since < .7 ? 1 - soft(.16, .7, m.since) : 0, u = soft(0, 1, m.wind) * (1 - hit), A = .68, wave = (s: number) => A * sin(f + s * 1.5), look = glance(m.t, m.id, 3.4), up = rest * (.8 + .2 * soft(-.3, .6, sin(t * .3)));
  b.hips!.position.set(.7 * hit * rest, b.hips!.userData.y as number, -RING * rest); set(b.hips, 0, wave(0) * w);
  for (let i = 1; i <= 15; i++) { const s = -i * .56; set(b["t" + i], 0, (wave(s) - wave(s + .56) + past(-s) - past(-s - .56)) * w + RINGS[i]! * (1 + breath * .012) * rest); }
  const F = [[.62, -.95], [.3, -.55], [-.5, .7 + look * .2]] as const, S = [[.38, -.62], [-.16, -.12], [-.2, .36]] as const;
  for (let i = 1; i <= 3; i++) { const s = i * .6, [p, y] = F[i - 1]!, [q, z] = S[i - 1]!; set(b["f" + i], (p * (up + .25 * u) * (1 - hit) + q * hit) * rest + m.flinch * .08, (wave(s) - wave(s - .6)) * w * .8 + (y * (1 + .25 * u) * (1 - hit) + z * hit) * rest); }
  set(b.head, (-.42 * up * (1 - hit) + .16 * u) * rest, (.8 * (1 - hit) + .38 * hit + look * .3 * (1 - hit) - .1 * u) * rest - wave(1.8) * .7 * w);
}
/** A wolf gallops: the back legs push together, then the front legs reach out, and the back bends with them. */
export function poseWolf(b: Bones, m: Motion) {
  const w = m.move, f = m.phase, rest = 1 - w, t = m.t + m.id * 3.7, breath = sin(t * 1.7), hit = m.since < .5 ? 1 - soft(.12, .5, m.since) : 0, u = soft(0, 1, m.wind) * (1 - hit), sniff = rest * soft(.55, .8, sin(t * .27 + 1)) * (1 - max(u, hit)), look = glance(m.t, m.id, 2.4) * .55 * rest * (1 - sniff) * (1 - max(u, hit)), flex = sin(f + .4);
  b.hips!.position.set((b.hips!.userData.x as number) - .22 * u + .6 * hit, (b.hips!.userData.y as number) + (.07 * sin(f + 1.6) + .01) * w - .13 * u + .1 * hit + breath * .008 * rest, 0);
  set(b.hips, .11 * flex * w - .05 * u + .12 * hit); set(b.body, -.2 * flex * w - .1 * u - .04 * hit + breath * .01 * rest); set(b.neck, (.12 * flex - .2) * w - .85 * sniff - .12 * u - .15 * hit + m.flinch * .25, look * .5); set(b.head, (.06 - .05 * flex) * w + .3 * sniff + sniff * sin(t * 9) * .04 + .2 * u + .18 * hit, look * .8);
  set(b.tail1, -.75 * w + .1 * flex * w - .5 * u - .4 * hit, sin(t * 1.4) * .12 * rest); set(b.tail2, -.35 * w - .3 * u, sin(t * 1.4 - .8) * .16 * rest);
  for (const [n, ph, k] of [["R", 0, 1], ["L", .55, -1]] as const) {
    const q = sin(f + ph), v = max(0, cos(f + ph)); set(b["leg" + n], (.72 * q + .05) * w + .28 * u - .55 * hit + .02 * k * rest); set(b["shin" + n], (-.1 - .75 * v) * w - .5 * u + .3 * hit); set(b["foot" + n], (.1 + .95 * v) * w + .4 * u - .1 * hit);
    const Q = sin(f + PI * .95 + ph), V = max(0, cos(f + PI * .95 + ph)); set(b["arm" + n], (.68 * Q - .05 - .15 * V) * w + .3 * u + (.75 + .15 * k) * hit); set(b["fore" + n], (.05 + .95 * V) * w - .35 * u + .3 * hit); set(b["paw" + n], -.95 * V * w - .4 * hit);
  }
}
/** A millipede: the body bends in a slow wave, and the legs ripple from the back to the front. It lifts its front to strike. */
export function poseMillipede(b: Bones, m: Motion) {
  const w = m.move, f = m.phase, t = m.t + m.id * 2.1, rest = 1 - w, hit = m.since < .5 ? 1 - soft(.1, .5, m.since) : 0, u = soft(0, 1, m.wind) * (1 - hit), look = glance(m.t, m.id, 2.6) * rest;
  for (let i = 0; b["s" + i] || i === 6; i++) { const front = i < 6; if (i !== 6) set(b["s" + i], front && i < 4 ? .16 * u - .05 * hit + m.flinch * .1 : 0, (front ? -1 : 1) * (.11 * sin(f * .35 + i * .6) * w + .07 * sin(t * .35 + i * .5) * rest) + (front ? look * .06 : 0)); for (const [n, g] of [["L", -1], ["R", 1]] as const) { const p = f * 1.3 + i * .85 + (g < 0 ? .5 : 0); set(b[`leg${i}${n}`], 0, .42 * sin(p) * w * g, -g * (.32 * max(0, cos(p)) * w + (i < 3 ? .3 * u : 0) + .03 * sin(t * 2 + i) * rest)); } }
  b.hips!.position.x = .4 * hit - .15 * u; set(b.head, .12 * u - .2 * hit + .05 * sin(t * 1.4) * rest, look * .35);
}
/** Every other dinosaur. Each one is a mix of a few habits: walks on four legs, swings its tail, bites, or claws. */
export type Habit = "ram" | "peck" | "tail" | "bite" | "claw";
export function poseDino(b: Bones, m: Motion, habit: Habit) {
  const w = m.move, f = m.phase, s = sin(f), rest = 1 - w, t = m.t + m.id * 3.7, breath = sin(t * 1.2), hit = m.since < .6 ? 1 - soft(.15, .6, m.since) : 0, u = soft(0, 1, m.wind), act = max(u, hit), four = !!b.armL, y0 = b.hips!.userData.y as number, x0 = b.hips!.userData.x as number, big = y0 > 1.8 ? .6 : 1;
  const eat = max(m.busy, rest * soft(.6, .85, sin(t * .23 + 1)) * (1 - act)), chew = eat * sin(t * 6) * .04, look = glance(m.t, m.id, 2.8) * .5 * rest * (1 - act) * (1 - eat), push = habit === "tail" ? 0 : -.3 * u + (habit === "ram" ? 1.1 : .7) * hit, tail = habit === "tail" ? -.9 * u + 1.7 * hit : 0;
  b.hips!.position.set(x0 + push, y0 + (cos(2 * f) * .04 - .03) * w * big + breath * .012 * rest, 0); set(b.hips, (four ? .01 : .04) * sin(2 * f) * w + (habit === "bite" ? .08 * u - .14 * hit : 0), s * .05 * w + (habit === "tail" ? .7 * u - .9 * hit : 0), s * .035 * w);
  set(b.body, breath * .012 * rest - (habit === "ram" ? .06 * hit : 0) - (four ? .05 : .16) * eat + m.flinch * .1, -s * .05 * w); const reach = four ? .3 : habit === "claw" ? .1 : .75;
  set(b.neck, sin(2 * f + .5) * (four ? .03 : .07) * w - reach * eat + chew + (habit === "ram" ? -.35 * u + .5 * hit : habit === "bite" ? .35 * u - .4 * hit : habit === "peck" ? .4 * u - .8 * hit : .1 * u) + m.flinch * .2, look * .6); set(b.head, -sin(2 * f + .5) * (four ? .02 : .06) * w - .1 * eat - chew + (habit === "ram" ? -.25 * u + .55 * hit : habit === "bite" ? .1 * u - .15 * hit : habit === "peck" ? -.3 * u + .3 * hit : 0), look * .7);
  set(b.tail1, breath * .02 + (habit === "bite" ? .1 * hit : 0), sin(f - .7) * .1 * w + sin(t * .6) * .08 * rest + tail * .55); set(b.tail2, sin(2 * f) * .03 * w, sin(f - 1.6) * .15 * w + sin(t * .6 - .9) * .14 * rest + tail * .7);
  if (b.trunk1) { set(b.trunk1, .12 * sin(t * .9) * rest + .1 * w * sin(f) + .5 * u - .2 * hit + .25 * eat, 0, .1 * sin(t * .6)); set(b.trunk2, .15 * sin(t * .9 - 1) * rest + .14 * w * sin(f - 1) + .7 * u + eat * (.5 + .5 * sin(t * 2)), 0, .12 * sin(t * .6 - .8)); }
  const step = (leg: string, shin: string, foot: string, ph: number, k: number) => { const q = sin(f + ph), v = max(0, cos(f + ph)); set(b[leg], (.42 * q * w + act * .1 * k) * (four ? .85 : 1)); set(b[shin], (-.06 - .55 * v) * w - act * .08); if (b[foot]) set(b[foot], (.05 + .6 * v) * w); };
  step("legR", "shinR", "footR", 0, 1); step("legL", "shinL", "footL", PI, -1); if (four) { step("armR", "foreR", "", PI * 1.15, 1); step("armL", "foreL", "", PI * .15, -1); }
  if (b.wingR) for (const [n, g] of [["R", 1], ["L", -1]] as const) set(b["wing" + n], (habit === "claw" ? 1.5 * u - .7 * hit + m.busy * (.6 + .5 * sin(t * 5 + g)) : 0) - .12 * w + breath * .03, g * (habit === "claw" ? -.5 * u + .5 * hit : 0));
}
/** It is always in the air: slow beats when it hovers, long glides when it travels. */
export function posePtera(b: Bones, m: Motion) {
  const t = m.t + m.id * 1.7, w = m.move, hit = m.since < .5 ? 1 - soft(.1, .5, m.since) : 0, u = soft(0, 1, m.wind), glide = w * soft(-.2, .5, sin(t * .7)) * (1 - max(u, hit)), beat = sin(t * (6.5 + 2 * u)) * (1 - glide * .85), late = sin(t * (6.5 + 2 * u) - .9) * (1 - glide * .85);
  b.body!.position.set(.5 * hit, -beat * .1 - .5 * hit + .3 * u, 0); set(b.body, .05 + .28 * (1 - w) + .2 * u - .5 * hit); set(b.neck, -.12 - .2 * (1 - w)); set(b.head, -.1 * (1 - w) - .1 * hit, glance(m.t, m.id, 2) * .5);
  for (const [n, g] of [["R", 1], ["L", -1]] as const) { set(b["wing" + n], 0, 0, g * -(beat * .5 + .12)); set(b["tip" + n], 0, 0, g * -(late * .45 - .1)); }
}
