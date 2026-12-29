// The endless land. Everything here follows from the world's number alone, so a place is always the same,
// no matter when or from which side someone gets there. It is made in square pieces, as they are needed.
import type { Species } from "./constants.ts";

export type Land = "valley" | "plains" | "jungle";
/** Tiles along one side of a piece, pieces along one side of the world, and tiles along one side of the world. You start in the middle, more than 20 minutes of walking from any edge. */
export const CH = 24, WIDE = 341, SIZE = CH * WIDE, HOME = SIZE / 2 + .5;
/** Worlds from before the land was endless were this big. They sit in the middle of the new land. */
export const OLD = 120, OLD_AT = CH * ((WIDE - OLD / CH) / 2);
/** A place where something lives. */
export type Site = { kind: "home" | "tribe" | "nest"; x: number; z: number; species?: Species; guards?: number; eggs?: number };

/** A number from 0 to 1 that only depends on where you ask. */
const hash = (s: number, x: number, z: number) => { let h = Math.imul(s ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(z | 0, 0x165667b1); h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d); h = Math.imul(h ^ h >>> 12, 0x297a2d39); return ((h ^ h >>> 15) >>> 0) / 4294967296; };
/** Soft hills between 0 and 1. */
function hills(s: number, x: number, z: number) { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(s, i, j) * (1 - a) + hash(s, i + 1, j) * a) * (1 - b) + (hash(s, i, j + 1) * (1 - a) + hash(s, i + 1, j + 1) * a) * b; }
const rough = (s: number, x: number, z: number) => hills(s, x, z) * .65 + hills(s + 1, x * 2.1, z * 2.1) * .35;
/** Random numbers in a fixed order. */
export const dice = (s: number, x: number, z: number) => { let n = 0; return () => hash(s + 7919 * ++n, x, z); };
const far = (a: { x: number; z: number }, x: number, z: number) => Math.hypot(a.x - x, a.z - z);
/** Where each kind likes to live. Close to water it can also be one of the last list. One nest in seven belongs to a stranger. */
export const LIVES: Record<Land | "water", Species[]> = { plains: ["galli", "trike", "anky", "stego"], valley: ["para", "trike", "anky"], jungle: ["raptor", "theri", "anky", "arthro"], water: ["para", "ptera"] };
const KINDS: Species[] = ["trike", "galli", "para", "anky", "theri", "ptera", "raptor", "stego", "arthro"], TRAIL = 40, REALM = 100, NEST = 40;

export class Earth {
  private first: Site[] = []; private known = new Map<string, Site | null>(); private shift: number;
  /** old: what the land looked like in a world from before it was endless. */
  constructor(private seed: number, private old?: Land) {
    const r = dice(seed, 1, 1); this.shift = r() * 7 | 0; if (old) return;
    const a = r() * 6.283, d = 52 + r() * 24, b = r() * 6.283, c = b + 2.1 + r() * 2, at = (a: number, d: number) => ({ x: Math.floor(HOME + Math.cos(a) * d) + .5, z: Math.floor(HOME + Math.sin(a) * d) + .5 });
    this.first = [{ kind: "home", x: HOME, z: HOME }, { kind: "tribe", ...at(a, d) }, { kind: "nest", ...at(b, 25 + r() * 5), species: "raptor", guards: 1, eggs: 2 }, { kind: "nest", ...at(c, 25 + r() * 5), species: "raptor", guards: 1, eggs: 2 }]; // you always start with neighbors, and with two easy nests
  }
  /** Inside a world from before the land was endless? */
  inOld(x: number, z: number, room = 0) { return !!this.old && x > OLD_AT - room && z > OLD_AT - room && x < OLD_AT + OLD + room && z < OLD_AT + OLD + room; }
  /** Green valley, dry plains or deep jungle. They change slowly from place to place. */
  land(x: number, z: number): Land { if (this.old && this.inOld(x, z)) return this.old; const n = rough(this.seed + 11, x / 85, z / 85) + (hills(this.seed + 13, x / 4, z / 4) - .5) * .03, m = rough(this.seed + 17, x / 85, z / 85); return n > .56 ? "plains" : m > .53 ? "jungle" : "valley"; }
  /** How thick the woods are here, from 0 to 2. */
  woods(x: number, z: number) { return Math.max(0, Math.min(2, (hills(this.seed + 19, x / 26, z / 26) - .18) * 2)); }

  private realm(i: number, j: number) { return this.once(`t${i},${j}`, () => { const r = dice(this.seed + 23, i, j), x = Math.floor((i + .22 + r() * .56) * REALM) + .5, z = Math.floor((j + .22 + r() * .56) * REALM) + .5; if (r() > .7 || far({ x: HOME, z: HOME }, x, z) < 62 || this.inOld(x, z, 30) || this.first.some(s => s.kind === "tribe" && far(s, x, z) < 55)) return null; return { kind: "tribe", x, z }; }); }
  private lair(i: number, j: number) {
    return this.once(`n${i},${j}`, () => {
      const r = dice(this.seed + 29, i, j), x = Math.floor((i + .2 + r() * .6) * NEST) + .5, z = Math.floor((j + .2 + r() * .6) * NEST) + .5, home = far({ x: HOME, z: HOME }, x, z);
      if (r() > .82 || home < 33 || this.inOld(x, z, 12) || this.first.some(s => s.kind === "nest" && far(s, x, z) < 17) || this.tribes(x, z, 18).length) return null;
      const boss = home > 45 && r() < .16; return { kind: "nest", x, z, species: boss ? this.pool(x, z) ? "boa" : "rex" : this.kind(x, z, ((i * 3 + j * 5 + this.shift) % 2520 + 2520) % 2520, r()) };
    });
  }
  private kind(x: number, z: number, n: number, luck: number) { if (luck < .15) return KINDS[n % KINDS.length]!; const l = LIVES[luck < .55 && this.pool(x, z) ? "water" : this.land(x, z)]; return l[n % l.length]!; }
  private once(key: string, make: () => Site | null) { let s = this.known.get(key); if (s === undefined) this.known.set(key, s = make()); return s; }
  private each(size: number, x: number, z: number, r: number, f: (i: number, j: number) => Site | null) { const o: Site[] = []; for (let j = Math.floor((z - r) / size); j <= Math.floor((z + r) / size); j++) for (let i = Math.floor((x - r) / size); i <= Math.floor((x + r) / size); i++) { const s = f(i, j); if (s && Math.abs(s.x - x) <= r && Math.abs(s.z - z) <= r) o.push(s); } return o; }
  private start(x: number, z: number, r: number, kind?: Site["kind"]) { return this.first.filter(s => (!kind || s.kind === kind) && Math.abs(s.x - x) <= r && Math.abs(s.z - z) <= r); }
  tribes(x: number, z: number, r: number) { return [...this.start(x, z, r, "tribe"), ...this.each(REALM, x, z, r, (i, j) => this.realm(i, j))]; }
  /** Every camp and nest in a square around this place. */
  sites(x: number, z: number, r: number) { return [...this.start(x, z, r), ...this.each(REALM, x, z, r, (i, j) => this.realm(i, j)), ...this.each(NEST, x, z, r, (i, j) => this.lair(i, j))]; }

  // Old game trails cross the land in both directions. No water or tree ever blocks them, so every place can be reached.
  private toTrail(v: number, w: number, k: number) { const t = v + hills(this.seed + k, w / 28, .5) * 9; return ((TRAIL / 2 - t) % TRAIL + TRAIL * 1.5) % TRAIL - TRAIL / 2; }
  /** How many tiles to the closest trail. */
  trail(x: number, z: number) { return Math.min(Math.abs(this.toTrail(x, z, 31)), Math.abs(this.toTrail(z, x, 37))); }
  private pool(x: number, z: number) { for (let b = -8; b <= 8; b += 2) for (let a = -8; a <= 8; a += 2) if (this.water(x + a, z + b)) return true; return false; }
  /** Rivers run where this is 0. They bend around camps and nests. */
  private stream(x: number, z: number, near: Site[]) {
    const f = (x: number, z: number) => { const s = this.seed, a = x + (hills(s + 41, x / 23, z / 23) - .5) * 22, b = z + (hills(s + 43, x / 23, z / 23) - .5) * 22; return hills(s + 47, a / 80, b / 80) - .5; };
    let v = f(x, z); for (const s of near) { const nest = s.kind === "nest", d = far(s, x, z) / (nest ? 12 : 27); if (d < 1) v += (f(s.x, s.z) < 0 ? -1 : 1) * (nest ? .12 : .4) * (1 - d * d) ** 2; } return v;
  }
  /** Which way the water runs here, and how far the middle of the river is, in tiles. */
  flow(x: number, z: number, near: Site[] = []) { const v = this.stream(x, z, near), a = this.stream(x + 1, z, near) - v, b = this.stream(x, z + 1, near) - v, g = Math.hypot(a, b) || 1e-6; return { x: -b / g, z: a / g, d: Math.abs(v) / Math.max(g, .004) }; }
  private water(x: number, z: number, near: Site[] = []) { return this.flow(x, z, near).d < 1.7 + hills(this.seed + 59, x / 13, z / 13) * 1.7 || rough(this.seed + 53, x / 21, z / 21) > .84; }
  /** 0 is dry, 1 is deep water, and 2 is a ford: shallow water you can walk through. near: the sites within 27 tiles. */
  wet(x: number, z: number, near: Site[]): 0 | 1 | 2 {
    if (!this.water(x, z, near)) return 0; let ford = this.trail(x, z) < 2;
    for (const s of near) { if (far(s, x, z) < (s.kind === "nest" ? 5 : 14)) return 0; if (Math.abs(z - s.z) < 1.7) { const d = this.toTrail(s.x, s.z, 31); if ((x - s.x) * d >= 0 && Math.abs(x - s.x) <= Math.abs(d)) ford = true; } } // everyone can walk from here to the trail
    return ford ? 2 : 1;
  }
}
