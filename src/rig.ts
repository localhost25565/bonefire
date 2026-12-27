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
