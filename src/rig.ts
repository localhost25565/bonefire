// How bodies move. Every pose is worked out from a few numbers, so moves blend instead of snapping.
import type * as THREE from "three";

export type Work = "pick" | "chop" | "mine" | "build" | "tame" | "";
export type Motion = { phase: number; move: number; t: number; id: number; work: Work; busy: number; wind: number; since: number; hold: number; flinch: number; armed: boolean };
export const still = (id = 0): Motion => ({ phase: id, move: 0, t: 0, id, work: "", busy: 0, wind: 0, since: 9, hold: 0, flinch: 0, armed: false });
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

/** A snake is one long chain. Moving, a wave runs from its head to its tail. Resting, it lies curled with its head up. */
export function poseSnake(b: Bones, m: Motion) {
  const w = m.move, f = m.phase, rest = 1 - w, t = m.t + m.id * 2.3, breath = sin(t * .9), hit = m.since < .6 ? 1 - soft(.12, .6, m.since) : 0, u = soft(0, 1, m.wind), act = max(u, hit), A = .5, k = .75, up = rest * (.6 + .4 * soft(-.3, .6, sin(t * .3)));
  b.hips!.position.set(.9 * hit - .35 * u, b.hips!.userData.y as number, 0); set(b.hips, 0, A / k * cos(f) * w);
  for (let i = 1; i <= 8; i++) set(b["t" + i], 0, A * sin(f - i * k) * w + (.36 + i * .06 + breath * .012) * rest);
  for (let i = 1; i <= 4; i++) set(b["f" + i], [0, .12, .3, .1, -.18][i]! * max(up, act) - (i > 2 ? .22 * hit : 0) + m.flinch * .08, -A * sin(f + i * k) * w * (1 - act) + ([0, -.35, -.5, .45, .55][i]! * (1 + .5 * u) + (i > 2 ? glance(m.t, m.id, 3.4) * .18 : 0)) * rest * (1 - hit));
  set(b.head, -.3 * max(up, act) + .28 * u - .1 * hit, (glance(m.t, m.id + 4, 2.6) * .4 * rest - A / k * cos(f + 5 * k) * w * .5) * (1 - act));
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
