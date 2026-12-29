// The rules of the game. No graphics, no clock and no Math.random in here,
// so a server can run this same file later.
import { K, COST, BUILD, DINO, MAKE, type Cost, type Item, type Species } from "./constants.ts";

/** Raise this when an old saved world can no longer be opened. */
const SAVE = 2;
export type Land = "valley" | "plains" | "jungle";
export type Water = "river" | "bends" | "streams" | "lakes";
export type Sky = "sun" | "rain" | "snow";
export const SIZE = 120, TICK = 1 / 20;
export type Res = "food" | "wood" | "stone";
export type Kind = "gatherer" | "hunter" | "farmer" | "scout" | "dino" | "baby" | "child" | "tree" | "berry" | "rock" | "fire" | "hut" | "pen" | "wall" | "gate" | "farm" | "tower" | "carcass" | "nest" | "egg";
/** What a grown person does. Anyone can do any of these, and can change at any time. */
export type Job = "gatherer" | "hunter" | "farmer" | "scout";
export const JOBS: Job[] = ["gatherer", "hunter", "farmer", "scout"];
export type { Species, Item };
export type Building = "hut" | "pen" | "wall" | "gate" | "farm" | "tower";
export const PLAYER = 0, ENEMY = 1, WILD = 2;
/** What you can plant from the bag. */
export type Seed = "tree" | "berry";
export type Plot = { x: number; z: number; seed: Seed; team: number };
/** Hides and bones from a hunt, and the head or skin of a giant. */
export type Pack = { hide: number; bone: number; trophy?: Species; /** Seeds a scout found. */ tree?: number; berry?: number };
type OrderType = "explore" | "ride" | "guard" | "plant" | "idle" | "move" | "gather" | "return" | "attack" | "steal" | "tame" | "build" | "family" | "breed";
/** What a dinosaur passes on: 1 is normal, and tint goes from ash (-1) to rust (1). */
export type Genes = { size: number; quick: number; tint: number };
export type Egg = { left: number; species: Species; genes?: Genes };
/** Everyone who ever lived in your tribe, so the family tree can remember them. */
export type Person = { name: string; girl: boolean; mum: number; dad: number; born: number; died: number; grown: boolean; /** Founders are 0, their children 1, and so on. */ gen: number; /** Their latest job. Children have none yet. */ job?: Job };
export type Ent = {
  id: number; kind: Kind; team: number; x: number; z: number; hp: number; max: number; dir: number;
  order: OrderType; target: number; path: [number, number][]; repath: number; goalX: number; goalZ: number;
  carry: Res | null; amount: number; hasEgg: boolean; work: number;
  cool: number; wind: number; /** Seconds it is still held by the giant snake. */ stuck: number; /** Where a wolf pack hunts. Wolves have no nest. */ den?: { x: number; z: number }; moving: boolean; age: number;
  species: Species; held: Egg | null; who: number; turn: boolean; adopt: boolean;
  eggs: Egg[]; mate: number; back: number; girl: boolean; genes: Genes; progress: number; left: number; home: number; variant: number; auto: boolean;
  /** The dinosaur it rides or the tower it stands on. */ on: number; rider: number; saddle: boolean; pack: Pack | null; /** Goes on hunting until told to stop. */ hunts: boolean;
};
export type Event = { t: "hit" | "die" | "hatch" | "tame" | "grow" | "steal" | "save" | "raid" | "built" | "msg" | "throw" | "gain" | "born" | "hold" | "sky" | "seed" | "plant" | "made" | "stuff" | "mount"; seed?: Seed; /** How high a spear starts. */ h?: number; x: number; z: number; text?: string; team?: number; x2?: number; z2?: number; kind?: Kind; by?: Kind; res?: "food" | "wood" | "stone"; n?: number; species?: Species; who?: number };
export type Command =
  | { t: "move"; ids: number[]; x: number; z: number }
  | { t: "act"; ids: number[]; target: number }
  | { t: "family" | "breed"; ids: number[] }
  | { t: "plant"; seed: Seed; ids: number[]; x: number; z: number }
  | { t: "remove"; ids: number[] }
  /** Scouts search the dark land on their own, and bring home what they find. */
  | { t: "explore"; ids: number[] }
  | { t: "job"; ids: number[]; job: Job }
  | { t: "make"; item: Item }
  /** Puts the nearest free hunter on a dinosaur or a tower, or brings everyone down. */
  | { t: "mount" | "down"; ids: number[] }
  | { t: "build"; kind: Building; ids: number[]; x: number; z: number; x2?: number; z2?: number; turn?: boolean; /** Wall pieces that were planned one by one. */ spots?: [number, number][] };

export const isUnit = (e: Ent) => isPerson(e) || e.kind === "dino" || e.kind === "baby" || e.kind === "child";
export const isPerson = (e: Ent): e is Ent & { kind: Job } => JOBS.includes(e.kind as Job);
export const grown = (e: Ent) => isUnit(e) && e.kind !== "baby" && e.kind !== "child";
export const isBuilding = (e: Ent) => e.kind === "fire" || e.kind === "hut" || e.kind === "pen" || e.kind === "farm" || e.kind === "tower" || isWall(e);
export const isWall = (e: { kind: Kind }) => e.kind === "wall" || e.kind === "gate";
export const flies = (e: Ent) => e.kind === "dino" && !!DINO[e.species].flies;
export const swims = (e: Ent) => (e.kind === "dino" || e.kind === "baby") && !!DINO[e.species].swims;
/** What this one can bring home, if anything. */
export const gives = (e: Ent, k?: Res) => e.kind === "gatherer" || (e.kind === "farmer" && k === "food") || (e.kind === "dino" && !!k && DINO[e.species].gives === k);
export const radius = (e: Ent) => e.kind === "dino" ? DINO[e.species].r * e.genes.size : RADIUS[e.kind];
/** The tiles a wall crosses, from one point to another. */
export function line(x: number, z: number, x2 = x, z2 = z): [number, number][] { const a = Math.floor(x), b = Math.floor(z), n = Math.min(SIZE, Math.max(Math.abs(Math.floor(x2) - a), Math.abs(Math.floor(z2) - b))), o: [number, number][] = []; for (let i = 0; i <= n; i++) o.push([Math.round(a + (Math.floor(x2) - a) * (n ? i / n : 0)) + .5, Math.round(b + (Math.floor(z2) - b) * (n ? i / n : 0)) + .5]); return o; }
export const gateTiles = (x: number, z: number, turn: boolean): [number, number][] => [-1, 0, 1].map(i => turn ? [x, z + i] : [x + i, z]);
const NAMES = [["Brog", "Tarn", "Oruk", "Dak", "Kesh", "Garo", "Ruk", "Toma", "Varg", "Jorr", "Enok", "Grom", "Haku", "Udo", "Bram", "Orso", "Kano", "Miro"], ["Asha", "Ula", "Neka", "Rua", "Oona", "Tala", "Sura", "Yara", "Mika", "Enna", "Kaya", "Lura", "Zina", "Orla", "Wena", "Isha", "Nuri", "Shani"]] as const;
export const RADIUS: Record<Kind, number> = { gatherer: .4, hunter: .4, farmer: .4, scout: .4, dino: .7, baby: .3, child: .3, tree: .6, berry: .7, rock: .9, fire: 1.1, hut: 1.9, pen: 2.2, wall: .5, gate: .9, farm: 1.8, tower: 1.2, carcass: .5, nest: .9, egg: .3 };
const GIVES: Partial<Record<Kind, Res>> = { tree: "wood", berry: "food", rock: "stone", farm: "food", carcass: "food" };
/** Meat is for people. The rest depends on who is asked. */
const can = (e: Ent, o: Ent) => o.kind === "carcass" ? e.kind !== "dino" : gives(e, GIVES[o.kind]);
/** Can this one be gathered from? Saplings must grow first, and a farm feeds only its own tribe. */
const ripe = (e: Ent, team: number) => !!GIVES[e.kind] && e.progress >= 1 && (e.kind !== "farm" || e.team === team);
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** Can this one put up buildings of this kind? */
const builds = (e: Ent, k: Kind) => e.kind === "gatherer" || (e.kind === "farmer" && k === "farm");

export class Sim {
  #farmers: Ent[] = [];
  t = 0; ents = new Map<number, Ent>(); events: Event[] = []; over: "" | "win" | "lose" = ""; why: "fire" | "people" = "fire"; /** Worlds saved before anyone could have any job do not have this. */ freeJobs = true;
  grid = new Uint8Array(SIZE * SIZE); // 0 free, 1 water, 2 blocked, 3 and 4 a gate that only opens for that tribe
  /** Which tiles you have explored: 0 is still dark. It never gets dark again. */ seen = new Uint8Array(SIZE * SIZE); private look = 0;
  res: Cost[] = [{ food: 120, wood: 90, stone: 0 }, { food: 200, wood: 150, stone: 60 }];
  seed: number; land: Land = "valley"; water: Water = "river"; wave = 0; nextRaid = K.firstRaid; enemyTrain = 20; gone = false; people: Person[] = []; private luck = [0, 0]; private warned = false;
  /** Rain and snow go smoothly from 0 to 1, for both tribes at once. */
  sky: Sky = "sun"; skyLeft = 95; rain = 0; snow = 0;
  stats = { hatched: 0, tamed: 0, stolen: 0, lostEggs: 0 };
  /** Seeds each tribe owns, and the places where they still have to be planted. */
  bag: Record<Seed, number>[] = [{ tree: 2, berry: 0 }, { tree: 0, berry: 0 }]; plots: Plot[] = []; planted = 0; private picked = [0, 0];
  /** Hides and bones, what was made from them, and trophies of beaten giants. */
  stuff = [{ hide: 0, bone: 0 }, { hide: 0, bone: 0 }]; made: Partial<Record<Item, boolean>>[] = [{}, {}]; saddles = [0, 0]; making: { item: Item; left: number } | null = null; trophies: Species[] = []; hunted = 0; nextHerd = 4;
  private next = 1; private rs: number;

  constructor(seed: number) {
    this.seed = seed; this.rs = (seed * 48271 + 11) % 2147483647 || 1; for (let i = 0; i < 5; i++) this.rand(); this.land = (["valley", "plains", "jungle"] as const)[this.rand() * 3 | 0]!; this.water = (["river", "bends", "streams", "lakes"] as const)[this.rand() * 4 | 0]!;
    for (let tries = 0; tries < 30; tries++) { this.ents.clear(); this.grid.fill(0); this.next = 1; this.people = []; this.makeMap(); if (this.fair()) break; }
    this.explore(); this.events = [];
  }
  save() { const { events: _, ents, grid, seen, ...rest } = this; return JSON.stringify({ v: SAVE, ...rest, ents: [...ents.values()], grid: grid.join(""), seen: seen.join("") }); }
  static load(text: string) { const { v, ents, grid, seen, stumps: _, ...rest } = JSON.parse(text); if (v !== SAVE) throw new Error(`made by another version (${v})`); const s = new Sim(rest.seed); Object.assign(s, rest); s.ents = new Map((ents as Ent[]).map(e => [e.id, { ...e, stuck: e.stuck ?? 0, on: e.on ?? 0, rider: e.rider ?? 0, saddle: !!e.saddle, pack: e.pack ?? null, hunts: !!e.hunts, ...(e.kind === "berry" && e.left < 1 ? { left: 120, progress: .02 } : {}), girl: !rest.freeJobs && isPerson(e) ? e.kind === "gatherer" : e.girl }])); s.freeJobs = true; for (const p of s.people) if (p.grown) p.job ??= p.girl ? "gatherer" : "hunter"; for (const p of s.people) p.gen ??= p.mum >= 0 ? 1 + Math.max(s.people[p.mum]!.gen, s.people[p.dad]!.gen) : p.born > 0 ? 1 : 0; s.grid = Uint8Array.from(grid as string, Number); if (seen) s.seen = Uint8Array.from(seen as string, Number); else { s.explore(); s.events = []; } return s; }
  /** Has your tribe been close enough to see this place? */
  knows(e: { x: number; z: number }) { const c = (v: number) => Math.max(0, Math.min(SIZE - 1, v | 0)); return this.seen[c(e.z) * SIZE + c(e.x)] === 1; }
  /** Everyone in your tribe lights up the land around them. */
  private explore() {
    const dark = this.list(e => (e.kind === "nest" || (e.kind === "fire" && e.team === ENEMY)) && !this.knows(e));
    for (const e of this.ents.values()) {
      if (e.team !== PLAYER || (isBuilding(e) && e.progress < 1) || isWall(e)) continue; const r = e.kind === "fire" ? K.seeFire : e.kind === "tower" ? K.seeTower : isBuilding(e) ? K.seeBuilding : flies(e) ? K.seeFlying : e.kind === "scout" ? K.seeScout : K.seeUnit;
      for (let j = Math.max(0, Math.floor(e.z - r)); j <= Math.min(SIZE - 1, e.z + r); j++) for (let i = Math.max(0, Math.floor(e.x - r)); i <= Math.min(SIZE - 1, e.x + r); i++) if (Math.hypot(i + .5 - e.x, j + .5 - e.z) <= r) this.seen[j * SIZE + i] = 1;
    }
    for (const e of dark) if (this.knows(e)) this.events.push({ t: "msg", x: e.x, z: e.z, text: e.kind === "fire" ? "You found the other tribe's camp" : `You found a ${DINO[e.species].name} nest` });
  }
  rand() { this.rs = (this.rs * 16807) % 2147483647; return this.rs / 2147483647; }
  private rr(a: number, b: number) { return a + this.rand() * (b - a); }
  get(id: number) { return this.ents.get(id); }
  list(f: (e: Ent) => boolean) { const o: Ent[] = []; for (const e of this.ents.values()) if (f(e)) o.push(e); return o; }
  fire(team: number) { for (const e of this.ents.values()) if (e.kind === "fire" && e.team === team) return e; }
  pop(team: number) { return this.list(e => e.team === team && (isUnit(e) || e.kind === "pen")).reduce((n, e) => n + (e.kind === "pen" ? e.eggs.length : (e.order === "family" || e.order === "breed") && e.id < e.mate ? 2 : 1), 0); } // children and eggs on the way count too
  /** Everyone alive in a tribe, children too. */ folk(team: number) { return this.list(e => e.team === team && (isPerson(e) || e.kind === "child") && e.hp > 0).length; }
  cap(team: number) { return K.perTent * this.list(e => e.team === team && e.kind === "hut" && e.progress >= 1).length; }
  free(x: number, z: number, team = -9, swim = false) { const i = x | 0, j = z | 0, g = this.grid[j * SIZE + i]; return x >= 1 && z >= 1 && x < SIZE - 1 && z < SIZE - 1 && (g === 0 || g === 3 + team || (swim && g === 1)); }
  private rename(girl: boolean) { const all = NAMES[girl ? 1 : 0]!, used = this.people.map(p => p.name), left = all.filter(n => !used.includes(n)); if (left.length) return left[this.rand() * left.length | 0]!; const n = all[this.rand() * all.length | 0]!; return `${n} ${["II", "III", "IV", "V", "VI", "VII", "VIII"][used.filter(u => u.startsWith(n)).length - 1] ?? used.length}`; }
  private join(girl: boolean, mum = -1, dad = -1, job?: Job, gen = 0) { return this.people.push({ name: this.rename(girl), girl, mum, dad, born: this.t, died: 0, grown: !!job, job, gen }) - 1; }
  /** Relatives share a parent or a grandparent. They never have children together. */
  related(a: number, b: number) { const up = (i: number, d: number): number[] => { const p = this.people[i]; return p ? [i, ...(d ? [...up(p.mum, d - 1), ...up(p.dad, d - 1)] : [])] : []; }, x = up(a, 2); return up(b, 2).some(i => x.includes(i)); }

  /** Only two people of the same age group, who are not family, have children together. */
  private match(a: Ent, b: Ent) { return this.people[a.who]?.gen === this.people[b.who]?.gen && !this.related(a.who, b.who); }

  add(kind: Kind, team: number, x: number, z: number, more: Partial<Ent> = {}): Ent {
    const hp = ({ gatherer: K.gathererHp, hunter: K.hunterHp, farmer: K.gathererHp, scout: K.scoutHp, dino: DINO[more.species ?? "raptor"].hp, baby: 30, child: 30, fire: 420, hut: 200, pen: 160, wall: 150, gate: 240, farm: 90, tower: 220 } as Record<string, number>)[kind] ?? 1;
    const e: Ent = { id: this.next++, kind, team, x, z, hp, max: hp, dir: this.rand() * 6.28, order: "idle", target: 0, path: [], repath: 0, goalX: x, goalZ: z, carry: null, amount: 0, hasEgg: false, work: 0, cool: 0, wind: 0, stuck: 0, moving: false, age: 0, species: "raptor", held: null, who: -1, turn: false, adopt: false, eggs: [], mate: 0, back: 0, girl: false, genes: { size: 1, quick: 1, tint: 0 }, progress: 1, left: kind === "tree" ? 60 : kind === "berry" ? 120 : kind === "rock" ? 160 : 0, home: 0, variant: this.rand() * 1000 | 0, auto: false, on: 0, rider: 0, saddle: false, pack: null, hunts: false, ...more };
    this.ents.set(e.id, e); this.block(e, true); return e;
  }
  private block(e: Ent, on: boolean) {
    if (isWall(e)) { for (const [x, z] of e.kind === "gate" ? gateTiles(e.x, e.z, e.turn) : [[e.x, e.z]] as const) this.grid[(z | 0) * SIZE + (x | 0)] = on ? e.kind === "gate" ? 3 + e.team : 2 : 0; return; }
    const r = ({ tree: 0, berry: 0, rock: 1, fire: 1, hut: 1.6, pen: 1.9, tower: .7 } as Record<string, number>)[e.kind]; if (r === undefined) return;
    for (let j = Math.floor(e.z - r); j <= Math.floor(e.z + r); j++) for (let i = Math.floor(e.x - r); i <= Math.floor(e.x + r); i++)
      if (i >= 0 && j >= 0 && i < SIZE && j < SIZE && Math.hypot(i + .5 - e.x, j + .5 - e.z) <= r + .45 && this.grid[j * SIZE + i] !== 1) this.grid[j * SIZE + i] = on ? 2 : 0;
  }
  private remove(e: Ent) { this.block(e, false); this.ents.delete(e.id); }

  // ---- map: your camp is in the middle. One half is made up, the other half is the same thing turned around, so there is as much to find on every side
  private makeMap() {
    const S = SIZE, H = S / 2, r = () => this.rand(), th = Math.PI / 4 + (r() * 4 | 0) * Math.PI / 2 + this.rr(-.25, .25), k = (H - 14.5) / Math.max(Math.abs(Math.cos(th)), Math.abs(Math.sin(th))) * this.rr(.92, 1);
    const bx = H + .5, bz = H + .5, ex = Math.round(H + Math.cos(th) * k) + .5, ez = Math.round(H + Math.sin(th) * k) + .5; // the other tribe lives near one of the corners, as far away as it can
    const len = Math.hypot(ex - H, ez - H), ax = (ex - H) / len, az = (ez - H) / len, along = (x: number, z: number) => (x - H) * ax + (z - H) * az, across = (x: number, z: number) => (x - H) * -az + (z - H) * ax; // two directions: toward their camp, and sideways
    const bend = this.water === "bends" ? this.rr(4.5, 7) : this.rr(1, 2.5), f1 = this.rr(.1, .16), f2 = this.rr(.24, .34), sgn = r() < .5 ? -1 : 1, flow = (q: number) => sgn * (Math.sin(q * f1) * bend + Math.sin(q * f2) * bend * .3), fords = [0, this.rr(17, 24), this.rr(38, 46)], off = this.rr(23, 27), lakes: [number, number, number][] = [];
    if (this.water === "lakes") for (let i = 0; i < 100 && lakes.length < 11; i++) { const x = this.rr(6, S - 6), z = this.rr(6, S - 6), R = this.rr(2.6, 5); if (along(x, z) < 0 || Math.hypot(x - bx, z - bz) < R + 13 || Math.hypot(x - ex, z - ez) < R + 11 || lakes.some(l => Math.hypot(l[0] - x, l[1] - z) < l[2] + R + 4)) continue; lakes.push([x, z, R]); }
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      let p = along(i + .5, j + .5), q = across(i + .5, j + .5); const far = p < 0; if (far) { p = -p; q = -q; } const x = H + p * ax - q * az, z = H + p * az + q * ax; // both halves come from the same numbers
      const wet = this.water === "lakes" ? lakes.some(l => { const a = Math.atan2(z - l[1], x - l[0]); return Math.hypot(x - l[0], z - l[1]) < l[2] * (1 + .16 * Math.sin(a * 3 + l[0]) + .1 * Math.sin(a * 5 + l[1])); }) : !(far && this.water !== "streams") /* one river, or a stream on each side */ && !fords.some(f => Math.abs(Math.abs(q) - f) < 2.3) && Math.abs(p - off - flow(q) * .8) < (this.water === "streams" ? 1.35 : 1.8);
      if (wet) this.grid[j * S + i] = 1;
    }
    const both = (kind: Kind, x: number, z: number, more: () => Partial<Ent> = () => ({})) => { if (!this.free(x, z) || !this.free(S - x, S - z)) return false; this.add(kind, WILD, x, z, more()); this.add(kind, WILD, S - x, S - z, more()); return true; };
    this.add("fire", PLAYER, bx, bz); this.add("fire", ENEMY, ex, ez);
    const camp = (kind: Kind, x: number, z: number) => { for (const [X, Z] of [[bx + x, bz + z], [ex - x, ez - z]] as const) if (this.free(X, Z)) this.add(kind, WILD, X, Z); }; // both camps start with the same things around them
    const a0 = r() * 6.28;
    const tx = Math.cos(a0 + 4.95) * 5.6, tz = Math.sin(a0 + 4.95) * 5.6; this.add("hut", PLAYER, bx + tx, bz + tz); this.add("hut", ENEMY, ex - tx, ez - tz); const ux = Math.cos(a0 + 3.6) * 6, uz = Math.sin(a0 + 3.6) * 6; this.add("hut", PLAYER, bx + ux, bz + uz); // six people need two tents
    for (let i = 0; i < 4; i++) camp("berry", Math.cos(a0 + i * .28) * 6.5, Math.sin(a0 + i * .28) * 6.5);
    for (let i = 0; i < 3; i++) camp("rock", Math.cos(a0 + 2.3 + i * .32) * 8, Math.sin(a0 + 2.3 + i * .32) * 8);
    // nests: two close ones with one guard, the others farther out
    const nests: [number, number][] = [];
    const nest = (here: Species, there: Species, guards: number, eggs: number, dmin: number, dmax: number) => {
      for (let k = 0; k < 500; k++) {
        const x = this.rr(5, S - 5), z = this.rr(5, S - 5), d = Math.hypot(x - bx, z - bz); if (d < dmin || d > dmax || along(x, z) < 4 || Math.hypot(x - ex, z - ez) < 17) continue;
        if (nests.some(n => Math.hypot(n[0] - x, n[1] - z) < 16) || !this.free(x, z) || !this.free(S - x, S - z)) continue;
        nests.push([x, z]);
        for (const [X, Z, kind] of [[x, z, here], [S - x, S - z, there]] as const) this.nest(kind, X, Z, guards || DINO[kind].guards, eggs || DINO[kind].eggs);
        return;
      }
    };
    nest("raptor", "raptor", 1, 2, 24, 31); // one easy nest on each side, everything else is a real trip
    const kinds: Species[] = ["trike", "galli", "para", "anky", "theri", "ptera"]; for (let i = 5; i > 0; i--) { const j = r() * (i + 1) | 0; [kinds[i], kinds[j]] = [kinds[j]!, kinds[i]!]; } // every world has all of them, three on each side
    nest(kinds[0]!, kinds[1]!, 1, 0, 32, 46); nest(kinds[2]!, kinds[3]!, 1, 0, 36, 60); nest(kinds[4]!, kinds[5]!, 1, 0, 36, 70);
    const side = r() < .5 ? -1 : 1; for (let k = 0; k < 160; k++) { const q = side * this.rr(38, 60), p = this.rr(-8, 8), X = H + p * ax - q * az, Z = H + p * az + q * ax; if (X < 6 || Z < 6 || X > S - 6 || Z > S - 6 || !this.free(X, Z) || !this.free(X + 2, Z) || !this.free(X - 2, Z) || nests.some(n => Math.hypot(n[0] - X, n[1] - Z) < 8 || Math.hypot(S - n[0] - X, S - n[1] - Z) < 8)) continue; nests.push([X, Z]); this.nest("rex", X, Z, 1, 1); break; } // one T. rex, far off to the side
    const pool = (x: number, z: number) => { for (let b = -5; b <= 5; b++) for (let a = -5; a <= 5; a++) if (this.grid[(z + b | 0) * S + (x + a | 0)] === 1) return true; return false; };
    for (let k = 0; k < 500; k++) { const X = this.rr(6, S - 6), Z = this.rr(6, S - 6); if (across(X, Z) * -side < 8 || Math.hypot(X - bx, Z - bz) < 34 || Math.hypot(X - ex, Z - ez) < 17 || X < 6 || Z < 6 || X > S - 6 || Z > S - 6 || !this.free(X, Z) || !this.free(X + 2, Z) || !this.free(X - 2, Z) || !pool(X, Z) || nests.some(n => Math.hypot(n[0] - X, n[1] - Z) < 8 || Math.hypot(S - n[0] - X, S - n[1] - Z) < 8)) continue; nests.push([X, Z]); this.nest("boa", X, Z, 1, 1); break; } // one Titanoboa on the other side, always by the water
    const clear = (x: number, z: number, q = 1) => ([[x, z], [S - x, S - z]] as const).every(([X, Z]) => Math.hypot(X - bx, Z - bz) > 9.5 * q && Math.hypot(X - ex, Z - ez) > 9.5 * q && Math.hypot(X - bx - tx, Z - bz - tz) > 5 && Math.hypot(X - ex + tx, Z - ez + tz) > 5 /* no trees in front of a tent */) && !nests.some(n => Math.hypot(n[0] - x, n[1] - z) < 4 || Math.hypot(S - n[0] - x, S - n[1] - z) < 4);
    const grove = (x: number, z: number, n: number, sp: number) => { for (let i = 0; i < n; i++) { const X = Math.floor(x + this.rr(-sp, sp)) + .5, Z = Math.floor(z + this.rr(-sp, sp)) + .5; if (clear(X, Z, .8)) both("tree", X, Z); } };
    for (let i = 0; i < 16; i++) { const x = Math.floor(Math.cos(a0 + 4) * 11 + this.rr(-3, 3)), z = Math.floor(Math.sin(a0 + 4) * 11 + this.rr(-3, 3)); if (Math.hypot(x, z) > 7.6 && Math.hypot(x - tx, z - tz) > 5 && Math.hypot(x - ux, z - uz) > 5 && clear(bx + x, bz + z, 0)) camp("tree", x, z); }
    const wood = { valley: [70, 6, 15, 3.2], plains: [44, 3, 9, 3.8], jungle: [100, 8, 17, 3.4] }[this.land]!; for (let i = 0; i < wood[0]!; i++) { const x = this.rr(3, S - 3), z = this.rr(3, S - 3); if (along(x, z) > 0 && clear(x, z)) grove(x, z, this.rr(wood[1]!, wood[2]!) | 0, wood[3]!); }
    for (let i = 0; i < 22; i++) { const x = this.rr(4, S - 4), z = this.rr(4, S - 4); if (along(x, z) > 3 && clear(x, z)) { both("berry", x, z); both("berry", x + 1.6, z + .5); } const X = this.rr(4, S - 4), Z = this.rr(4, S - 4); if (along(X, Z) > 3 && clear(X, Z)) both("rock", X, Z); }
    // you start with six people who are not family: three women and three men, three gatherers and three hunters
    for (let i = 0; i < 6; i++) { const girl = i % 2 === 0, job: Job = i < 3 ? "gatherer" : "hunter"; this.add(job, PLAYER, bx + (i - 2.5) * .95, bz + 2.7 + i % 2 * .8, { dir: 1.2 + i * .15, girl, who: this.join(girl, -1, -1, job) }); }
    this.add("gatherer", ENEMY, ex - 1.2, ez + 2.6, { girl: true }); this.add("hunter", ENEMY, ex + 1.2, ez + 2.6);
    this.fire(ENEMY)!.eggs = [{ left: K.tribeEgg, species: "raptor" }, { left: K.tribeEgg * 3, species: "trike" }, { left: 1e6, species: "anky" }]; // the tribe hatches the first two in time, and you can take any of them
  }
  private nest(species: Species, x: number, z: number, guards: number, eggs: number) { const n = this.add("nest", WILD, x, z, { species, eggs: Array.from({ length: eggs }, () => ({ left: 0, species })) }), w = DINO[species].r + .9; for (let g = 0; g < guards; g++) this.add("dino", WILD, x + (g ? w : -w), z + .8, { species, home: n.id }); }
  private fair() {
    const f = this.fire(PLAYER)!, seen = new Uint8Array(SIZE * SIZE), q = [Math.floor(f.z + 2.5) * SIZE + Math.floor(f.x)]; seen[q[0]!] = 1;
    for (let h = 0; h < q.length; h++) { const c = q[h]!, i = c % SIZE, j = (c / SIZE) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const x = i + a, z = j + b, n = z * SIZE + x; if (x > 0 && z > 0 && x < SIZE - 1 && z < SIZE - 1 && !seen[n] && !this.grid[n]) { seen[n] = 1; q.push(n); } } }
    const near = (e: Ent, r: number) => { for (let a = 0; a < 6.28; a += .4) { const x = (e.x + Math.cos(a) * r) | 0, z = (e.z + Math.sin(a) * r) | 0; if (seen[z * SIZE + x]) return true; } return false; };
    return near(this.fire(ENEMY)!, 2.6) && this.list(e => e.kind === "nest").length === 10 && this.list(e => e.kind === "nest").every(e => near(e, 1.2));
  }

  // ---- finding a way (A*)
  findPath(sx: number, sz: number, gx: number, gz: number, reach: number, team = -9, swim = false): [number, number][] {
    const shut = (n: number) => { const g = this.grid[n]; return !!g && !(swim && g === 1); };
    const S = SIZE, g = new Float32Array(S * S).fill(1e9), from = new Int32Array(S * S).fill(-1), s = (sz | 0) * S + (sx | 0), heap: [number, number][] = [];
    const h = (n: number) => Math.max(0, Math.hypot(n % S + .5 - gx, ((n / S) | 0) + .5 - gz) - reach);
    const push = (f: number, n: number) => { let i = heap.push([f, n]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p]![0] <= heap[i]![0]) break; [heap[p], heap[i]] = [heap[i]!, heap[p]!]; i = p; } };
    const pop = () => { const top = heap[0]!, l = heap.pop()!; if (heap.length) { heap[0] = l; for (let i = 0; ;) { let m = i; for (const c of [i * 2 + 1, i * 2 + 2]) if (c < heap.length && heap[c]![0] < heap[m]![0]) m = c; if (m === i) break;[heap[m], heap[i]] = [heap[i]!, heap[m]!]; i = m; } } return top[1]; };
    g[s] = 0; push(h(s), s); let best = s, bh = h(s); const done = new Uint8Array(S * S);
    while (heap.length) {
      const n = pop(); if (done[n]) continue; done[n] = 1; const hn = h(n); if (hn < bh) { bh = hn; best = n; } if (hn <= .001) break;
      const i = n % S, j = (n / S) | 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        if (!a && !b) continue; const x = i + a, z = j + b; if (x < 1 || z < 1 || x >= S - 1 || z >= S - 1) continue; const m = z * S + x;
        if ((shut(m) && this.grid[m] !== 3 + team) || (a && b && (shut(j * S + x) || shut(z * S + i)))) continue;
        const c = g[n]! + (a && b ? 1.414 : 1); if (c < g[m]!) { g[m] = c; from[m] = n; push(c + h(m), m); }
      }
    }
    const p: [number, number][] = []; for (let n = best; n !== s && n >= 0; n = from[n]!) p.push([n % S + .5, ((n / S) | 0) + .5]);
    p.reverse(); if (reach < .6 && bh < .6 && this.free(gx, gz, team, swim)) p.push([gx, gz]); return this.smooth(sx, sz, p, team, swim);
  }
  private clearLine(x: number, z: number, X: number, Z: number, team: number, swim: boolean) { const d = Math.hypot(X - x, Z - z), n = Math.ceil(d * 4), px = -(Z - z) / (d || 1) * .3, pz = (X - x) / (d || 1) * .3; for (let i = 0; i <= n; i++) { const a = x + (X - x) * i / n, b = z + (Z - z) * i / n; if (!this.free(a + px, b + pz, team, swim) || !this.free(a - px, b - pz, team, swim)) return false; } return true; }
  private smooth(x: number, z: number, p: [number, number][], team: number, swim: boolean) { const o: [number, number][] = []; let i = 0; while (i < p.length) { let j = Math.min(p.length - 1, i + 12); while (j > i && !this.clearLine(x, z, p[j]![0], p[j]![1], team, swim)) j--; o.push(p[j]!);[x, z] = p[j]!; i = j + 1; } return o; }

  private route(e: Ent, x: number, z: number, reach: number) { if (!flies(e)) return this.findPath(e.x, e.z, x, z, reach, e.team, swims(e)); const d = Math.hypot(x - e.x, z - e.z), f = Math.max(0, d - reach) / (d || 1); return d > reach ? [[e.x + (x - e.x) * f, e.z + (z - e.z) * f]] as [number, number][] : []; }

  // ---- commands: the only way a player can change the world
  cmd(team: number, c: Command): string {
    if (this.over) return ""; const mine = (ids: number[]) => ids.map(i => this.get(i)).filter((e): e is Ent => !!e && e.team === team && grown(e) && e.order !== "ride" || !!e && e.team === team && e.order === "ride" && !e.on); // whoever sits on a dinosaur goes where it goes
    if (c.t === "make") {
      const m = MAKE[c.item], q = this.stuff[team]!, r = this.res[team]!; if (this.made[team]![c.item] && c.item !== "saddle") return "You already have this"; if (this.making) return "Something else is being made";
      for (const [have, need, name] of [[q.hide, m.hide, "hides"], [q.bone, m.bone, "bones"], [r.wood, m.wood, "wood"], [r.stone, m.stone, "stone"]] as const) if (have < need) return `Not enough ${name}`;
      q.hide -= m.hide; q.bone -= m.bone; r.wood -= m.wood; r.stone -= m.stone; this.making = { item: c.item, left: K.makeTime }; return "";
    }
    if (c.t === "down") { for (const e of this.list(e => e.team === team && !!e.on && c.ids.includes(e.on))) this.idle(e); return ""; }
    if (c.t === "job") {
      for (const e of c.ids.map(i => this.get(i))) {
        if (!e || e.team !== team || !isPerson(e) || e.kind === c.job) continue; this.idle(e); e.hunts = false; const part = e.hp / e.max; e.kind = c.job; e.max = c.job === "hunter" ? K.hunterHp : c.job === "scout" ? K.scoutHp : K.gathererHp; e.hp = e.max * part; // just as hurt as before
        const p = this.people[e.who], own = this.fire(team); if (p) p.job = c.job; if (own && (e.amount || e.pack || e.hasEgg)) this.order(e, "return", own.id); // whatever they carry still comes home
      } return "";
    }
    if (c.t === "explore") { for (const e of mine(c.ids)) if (e.kind === "scout") { e.hunts = true; e.back = 0; const own = this.fire(team); if (own && (e.amount || e.pack || e.hasEgg)) this.order(e, "return", own.id); else this.order(e, "explore"); } return ""; }
    if (c.t === "mount") {
      let why = ""; for (const t of c.ids.map(i => this.get(i))) {
        if (!t || t.team !== team || (t.kind === "tower" ? t.progress < 1 : t.kind !== "dino" || !DINO[t.species].rides || t.rider)) continue; const beast = t.kind === "dino"; if (beast && !this.seat(t)) { why = "Make a saddle in your bag first"; continue; }
        const h = this.list(e => e.team === team && e.kind === "hunter" && !e.on && !e.hasEgg && !["family", "ride", "guard"].includes(e.order)).sort((a, b) => dist(a, t) - dist(b, t))[0]; if (!h) { why = "You need a free hunter"; continue; } this.order(h, beast ? "ride" : "guard", t.id);
      } return why;
    }
    if (c.t === "move" || c.t === "act") for (const e of mine(c.ids)) e.hunts = false;
    if (c.t === "move") { const u = mine(c.ids), n = Math.ceil(Math.sqrt(u.length)); u.forEach((e, i) => { let x = c.x + (i % n - (n - 1) / 2) * 1.2, z = c.z + (((i / n) | 0) - (n - 1) / 2) * 1.2; if (!this.free(x, z, -9, swims(e))) { x = c.x; z = c.z; } this.order(e, "move", 0, x, z); }); return ""; }
    if (c.t === "act") {
      const t = this.get(c.target); if (!t) return ""; let why = "";
      for (const e of mine(c.ids)) {
        const beast = e.kind === "dino", hands = !beast, thief = hands || DINO[e.species].steals || !!e.rider; // a rider can grab an egg from the saddle
        if (GIVES[t.kind] && (t.kind !== "farm" || (t.team === team && t.progress >= 1))) { if (!ripe(t, team)) { why = `This ${t.kind === "berry" ? "bush" : "tree"} is still growing`; continue; } if (can(e, t)) this.order(e, "gather", t.id); else this.order(e, "move", 0, t.x, t.z); }
        else if (t.kind === "egg" || (t.kind === "nest" && t.eggs.length) || (t.kind === "fire" && t.team !== team && t.eggs.length && ((hands && e.kind !== "hunter") || (beast && thief)))) { if (thief) this.order(e, "steal", t.id); else this.order(e, "move", 0, t.x, t.z); }
        else if (t.kind === "nest") why = "This nest is empty";
        else if (t.kind === "baby" && t.team === WILD) {
          if (!hands) continue; if (e.hasEgg) continue;
          if (!this.list(p => p.team === team && p.kind === "pen" && p.progress >= 1).length) { why = "Build a pen first"; continue; }
          if (this.pop(team) >= this.cap(team)) { why = "Build a tent for more room"; continue; }
          if (this.res[team]!.food < K.tameFood) { why = `Taming needs ${K.tameFood} food`; continue; } this.order(e, "tame", t.id); return "";
        }
        else if (t.team === team && e.kind === "hunter" && t.kind === "tower" && t.progress >= 1) this.order(e, "guard", t.id);
        else if (t.team === team && e.kind === "hunter" && t.kind === "dino" && DINO[t.species].rides && !t.rider) { if (e.hasEgg) why = "Bring the egg home first"; else if (this.seat(t)) this.order(e, "ride", t.id); else why = "Make a saddle in your bag first"; }
        else if (t.team === team) { if (isBuilding(t) && t.progress < 1 && builds(e, t.kind)) this.order(e, "build", t.id); else if (t.kind === "fire" && (e.carry || e.hasEgg)) this.order(e, "return", t.id); else this.order(e, "move", 0, t.x, t.z + RADIUS[t.kind] + 1); }
        else if (!this.foe(e, t)) { if (flies(t)) why = "Only hunters can hit it: it flies"; } else if (hands && e.kind !== "hunter" && t.kind === "dino" && DINO[t.species].prey) { why = "It is too fast. Send a hunter"; } else { this.order(e, "attack", t.id); e.hunts = e.kind === "hunter" && t.kind === "dino" && !!DINO[t.species].prey; }
      }
      return why;
    }
    if (c.t === "family" || c.t === "breed") {
      const family = c.t === "family", place = this.list(e => e.team === team && e.kind === (family ? "hut" : "pen") && e.progress >= 1 && !e.eggs.length && !this.list(u => u.order === "breed" && u.target === e.id).length), ready = (f: (e: Ent) => boolean) => this.list(e => e.team === team && f(e) && !e.hasEgg && !e.on && !e.rider && !["family", "breed", "attack", "steal", "tame", "ride", "guard", "explore"].includes(e.order)).sort((a, b) => +c.ids.includes(b.id) - +c.ids.includes(a.id) || +(a.order !== "idle") - +(b.order !== "idle") || a.id - b.id);
      if (!place.length) return family ? "Build a tent first" : this.list(e => e.team === team && e.kind === "pen" && e.progress >= 1).length ? "The pen already has an egg" : "Build a pen first"; if (this.pop(team) >= this.cap(team)) return "Build a tent for more room";
      let a: Ent | undefined, b: Ent | undefined, paired = true; if (family) { const all = ready(isPerson), w = all.filter(e => e.girl), m = all.filter(e => !e.girl); const kids = (e: Ent, o?: Ent) => this.people.filter(p => e.who >= 0 && (p.mum === e.who || p.dad === e.who) && (!o || p.mum === o.who || p.dad === o.who)).length, near = (e: Ent) => c.ids.includes(e.id) ? -99 : kids(e); w.sort((p, q) => near(p) - near(q)); m.sort((p, q) => near(p) - near(q)); for (const p of w) { b = m.find(q => this.match(p, q) && kids(p, q) < 4); if (b) { a = p; break; } } if (!a) { paired = false; [a, b] = all.sort((p, q) => near(p) - near(q)); } } else { const r = ready(e => e.kind === "dino"); a = r.find(p => r.some(q => q !== p && q.species === p.species)); b = r.find(q => q !== a && q.species === a?.species); } if (!a || !b) return family ? "Everyone is busy. It takes two free people" : "It takes two free adult animals of the same kind";
      const cost = COST[family ? "child" : "egg"]!; if (this.res[team]!.food < cost.food) return "Not enough food"; const spot = place.sort((p, q) => dist(p, a) - dist(q, a))[0]!; // paid when it happens, so nothing is lost if they are interrupted
      for (const e of [a, b]) { e.back = e.order === "gather" ? e.target : e.order === "return" ? e.home || e.back : 0; this.order(e, c.t, spot.id); e.adopt = family && !paired; } a.mate = b.id; b.mate = a.id; return "";
    }
    if (c.t === "build") {
      const u = mine(c.ids).filter(e => builds(e, c.kind)); if (!u.length) return "Select a gatherer first";
      if (c.kind === "wall") { const put: Ent[] = [], all = (c.spots ?? line(c.x, c.z, c.x2, c.z2)).filter(([x, z]) => this.canBuild("wall", x, z) && (team !== PLAYER || this.knows({ x, z }))); if (!all.length) return "There is no room here"; let no = ""; for (const [x, z] of all) { no = this.pay(team, COST.wall!); if (no) break; const b = this.add("wall", team, x, z, { progress: 0 }); b.hp = 10; put.push(b); } if (!put.length) return no; for (const e of u) this.order(e, "build", put.sort((p, q) => dist(p, e) - dist(q, e))[0]!.id); return no; }
      if (team === PLAYER && !this.knows(c)) return "Explore this place first"; if (!this.canBuild(c.kind, c.x, c.z, c.turn, team)) return "There is no room here";
      const no = this.pay(team, COST[c.kind]!); if (no) return no; if (c.kind === "gate") for (const [x, z] of gateTiles(c.x, c.z, !!c.turn)) for (const w of this.list(e => e.kind === "wall" && e.x === x && e.z === z)) this.remove(w); const b = this.add(c.kind, team, c.x, c.z, { progress: 0, turn: !!c.turn }); b.hp = 20; for (const e of u) this.order(e, "build", b.id); return "";
    }
    if (c.t === "plant") {
      const u = mine(c.ids).filter(e => e.kind === "gatherer" || e.kind === "farmer"); if (!u.length) return "Select a farmer or a gatherer first"; if (this.spare(c.seed, team) < 1) return `You have no ${c.seed} seeds left`; if (team === PLAYER && !this.knows(c)) return "Explore this place first"; if (!this.canPlant(c.x, c.z)) return "There is no room here";
      this.plots.push({ x: c.x, z: c.z, seed: c.seed, team }); for (const e of u) if (e.order !== "plant") { e.back = e.order === "gather" ? e.target : e.order === "return" ? e.home || e.back : 0; this.order(e, "plant"); } return "";
    }
    if (c.t === "remove") { let why = ""; for (const e of c.ids.map(i => this.get(i))) { if (!e || e.team !== team || !isBuilding(e) || e.kind === "fire") continue; if (e.eggs.length) { why = "There is an egg in this pen"; continue; } const b = COST[e.kind]!, q = this.res[team]!; for (const k of ["food", "wood", "stone"] as const) q[k] += Math.floor(b[k] / 2); this.events.push({ t: "die", x: e.x, z: e.z, team, kind: e.kind }); this.remove(e); } return why; }
    return "";
  }
  private pay(team: number, c: Cost) { const r = this.res[team]!; for (const k of ["food", "wood", "stone"] as const) if (r[k] < c[k]) return `Not enough ${k}`; r.food -= c.food; r.wood -= c.wood; r.stone -= c.stone; return ""; }
  canBuild(kind: Building, x: number, z: number, turn = false, team = PLAYER) { if (kind === "wall" || kind === "gate") return (kind === "wall" ? [[x, z] as const] : gateTiles(x, z, turn)).every(([a, b]) => this.free(a, b) || (kind === "gate" && !!this.list(e => e.kind === "wall" && e.team === team && e.x === a && e.z === b).length)) && !this.list(e => e.kind === "nest" && dist(e, { x, z }) < 2.4).length; const r = RADIUS[kind] + .3; for (let b = -r; b <= r; b += .5) for (let a = -r; a <= r; a += .5) if (Math.hypot(a, b) <= r && !this.free(x + a, z + b)) return false; return !this.list(e => ((isBuilding(e) && !isWall(e)) || e.kind === "nest") && dist(e, { x, z }) < r + RADIUS[e.kind] + .8).length; }
  /** Seeds that are not already meant for a marked place. */
  spare(seed: Seed, team: number) { return this.bag[team]![seed] - this.plots.filter(p => p.seed === seed && p.team === team).length; }
  /** Plants need open ground, away from buildings and nests, and with room to walk between them. */
  canPlant(x: number, z: number, own?: Plot) { return this.free(x, z) && !this.plots.some(p => p !== own && Math.hypot(p.x - x, p.z - z) < 1.4) && !this.list(e => (e.kind === "tree" || e.kind === "berry" ? 1.4 : isBuilding(e) || e.kind === "nest" ? RADIUS[e.kind] + 1.2 : 0) > dist(e, { x, z })).length; }
  private seeds(team: number, seed: Seed, n: number, e: Ent) { if (team !== PLAYER && team !== ENEMY) return; this.bag[team]![seed] += n; this.events.push({ t: "seed", seed, n, team, x: e.x, z: e.z }); }
  /** Is there a saddle for this one? */
  private seat(t: Ent) { return t.saddle || this.saddles[t.team]! > this.list(e => e.team === t.team && e.order === "ride" && !e.on && e.target !== t.id && !this.get(e.target)?.saddle).length; }
  /** Hunters standing on this tower. */
  crew(t: Ent) { return this.list(e => e.on === t.id); }
  /** Back on the ground, on the nearest free spot. */
  private down(e: Ent) { const m = this.get(e.on); e.on = 0; e.wind = 0; if (m) m.rider = 0; if (this.free(e.x, e.z, e.team) && !m) return; for (let r = 1; r < 6; r += .5) for (let a = 0; a < 6.3; a += .5) { const x = (m ?? e).x + Math.cos(a + 1.2) * r, z = (m ?? e).z + Math.sin(a + 1.2) * r; if (r >= (m ? radius(m) + .5 : 0) && this.free(x, z, e.team)) { e.x = x; e.z = z; return; } } }
  order(e: Ent, order: OrderType, target = 0, x = e.x, z = e.z, auto = false) { if (e.on) { this.down(e); if (order === "idle" || auto) { x = e.x; z = e.z; } } e.order = order; e.target = target; e.path = []; e.repath = 0; e.work = 0; e.goalX = x; e.goalZ = z; e.auto = auto; if (order === "move") { e.path = this.route(e, x, z, .5); if (!e.path.length) e.order = "idle"; } }

  // ---- one step of time
  step() {
    if (this.over) return; this.t += TICK; this.#farmers = this.list(e => e.kind === "farmer");
    for (const e of [...this.ents.values()]) { if (!this.ents.has(e.id)) continue; e.age += TICK; if (isUnit(e)) this.unit(e); else if (isBuilding(e)) this.building(e); else if ((e.kind === "tree" || e.kind === "berry") && e.progress < 1) e.progress = Math.min(1, e.progress + TICK / (e.kind === "tree" ? K.treeGrow : K.berryGrow) * this.growth(e)); else if (e.kind === "carcass" && e.progress < 1) e.progress = Math.min(1, e.progress + TICK / K.bodyFades); /* the body goes first, then the meat is there */ else if (e.kind === "carcass" && e.age > K.meatStays) this.remove(e); }
    this.spread(); this.tribe(); this.weather(); this.herds(); this.craft(); if ((this.look -= TICK) <= 0) { this.look = .4; this.explore(); } if (this.plots.length && !this.list(e => e.team === PLAYER && e.order === "plant").length) this.plots = [];
  }
  /** How fast plants grow: twice as fast in the rain, not at all in the snow. A farmer close by makes them grow twice as fast. */
  private growth(e: Ent) { return (1 + this.rain) * (1 - this.snow) * (this.#farmers.some(f => dist(f, e) < K.farmerSees) ? 2 : 1); }
  private weather() {
    this.skyLeft -= TICK; if (this.skyLeft <= 0) this.change(this.sky !== "sun" ? "sun" : this.t < 400 || this.rand() < { valley: .5, plains: .45, jungle: .85 }[this.land] ? "rain" : "snow");
    const slide = (now: number, on: boolean, up: number, down: number) => Math.max(0, Math.min(1, now + (on ? TICK / up : -TICK / down))); this.rain = slide(this.rain, this.sky === "rain", 5, 6); this.snow = slide(this.snow, this.sky === "snow", 14, 16);
  }
  change(sky: Sky) { this.sky = sky; this.skyLeft = sky === "sun" ? this.rr(80, 130) * (this.land === "plains" ? 1.4 : 1) : this.rr(45, 75); this.events.push({ t: "sky", x: 0, z: 0, text: sky === "rain" ? "Rain! Plants grow faster, but your fire burns low and Titanoboa roams" : sky === "snow" ? "Snow! Dire wolves are hunting. Stay near the fire" : "The sky is clear again" }); if (sky === "snow") this.packs(); }
  /** The same place, seen from the other tribe's camp. Without them there is only one. */
  private twin(x: number, z: number): (readonly [number, number])[] { const f = this.fire(PLAYER), o = this.fire(ENEMY); return f && o ? [[x, z], [o.x + f.x - x, o.z + f.z - z]] : [[x, z]]; }
  /** One pack for each tribe, just as far from both camps. Each brings a pup that can be tamed. */
  private packs() {
    const f = this.fire(PLAYER), S = SIZE; if (!f) return; const near = (x: number, z: number) => this.list(e => (e.kind === "nest" || isBuilding(e) || (isUnit(e) && e.team !== WILD)) && dist(e, { x, z }) < 9).length > 0;
    for (let k = 0; k < 200; k++) { const a = this.rr(0, 6.28), d = this.rr(24, 34), x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d; if (x < 4 || z < 4 || x > S - 4 || z > S - 4 || !this.twin(x, z).every(p => this.free(...p)) || near(x, z)) continue;
      for (const [X, Z] of this.twin(x, z)) { const den = { x: X, z: Z }; let first = 0; for (let i = 0; i < (this.t > 900 ? 3 : 2); i++) { const w = this.add("dino", WILD, X + (i - .5) * .9, Z + (i % 2) * .8, { species: "wolf", den }); first ||= w.id; } this.add("baby", WILD, X, Z + 1.4, { species: "wolf", home: first, genes: { size: this.rr(.9, 1.12), quick: this.rr(.9, 1.12), tint: this.rr(-.6, .6) } }); } return; }
  }
  private craft() { const m = this.making; if (!m) return; m.left -= TICK; if (m.left > 0) return; this.making = null; if (m.item === "saddle") this.saddles[PLAYER]!++; else this.made[PLAYER]![m.item] = true; const f = this.fire(PLAYER); this.events.push({ t: "made", x: f?.x ?? 0, z: f?.z ?? 0, team: PLAYER, text: m.item === "saddle" ? "Saddle ready. Select a dinosaur and press Ride" : `${MAKE[m.item].name} ready: ${MAKE[m.item].does.toLowerCase()}` }); }
  /** Small herds wander in now and then, one for each tribe, just as far from both camps. */
  private herds() {
    this.nextHerd -= TICK; if (this.nextHerd > 0) return; this.nextHerd = K.herdEvery; const f = this.fire(PLAYER), S = SIZE; if (!f || this.list(e => e.kind === "dino" && e.team === WILD && !!DINO[e.species].prey).length > 3) return;
    for (let k = 0; k < 300; k++) { const a = this.rr(0, 6.28), d = this.rr(12, 22), x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d; if (x < 4 || z < 4 || x > S - 4 || z > S - 4 || !this.twin(x, z).every(p => this.free(...p)) || !this.quiet(x, z, k < 200 ? 15 : 12) || this.list(e => (e.kind === "nest" || isBuilding(e) || (isUnit(e) && e.team !== WILD)) && dist(e, { x, z }) < 7).length || !this.findPath(f.x, f.z + 2.6, x, z, 2, PLAYER).length) continue;
      const n = this.rand() < .5 ? 2 : 3; for (const [X, Z] of this.twin(x, z)) for (let i = 0; i < n; i++) this.add("dino", WILD, X + (i - 1) * .9, Z + (i % 2) * .8, { species: "dryo", den: { x: X, z: Z } }); return; }
  }
  private quiet(x: number, z: number, d: number) { return !this.list(e => e.kind === "nest" && dist(e, { x, z }) < d).length; }
  /** Eats, looks up, and runs when a hunter comes too close or a spear hits. */
  private graze(e: Ent) {
    if (e.order === "move") { this.walk(e); if (!e.path.length) { e.auto = false; e.back = this.t + 3; this.idle(e); } return; } e.moving = false; const t = this.t > e.back && this.nearest(e, K.preySight, o => o.team !== WILD && grown(o) && !o.on); if (t) return this.bolt(e, t);
    if (this.rand() < TICK * .25) this.order(e, "move", 0, e.x + this.rr(-3, 3), e.z + this.rr(-3, 3));
  }
  private bolt(e: Ent, from: { x: number; z: number }) { const a = Math.atan2(e.z - from.z, e.x - from.x); for (const [turn, far] of [[0, 7], [.5, 7], [-.5, 7], [1.1, 6], [-1.1, 6], [1.8, 5], [-1.8, 5]] as const) { const x = e.x + Math.cos(a + turn) * far, z = e.z + Math.sin(a + turn) * far; if (x < 3 || z < 3 || x > SIZE - 3 || z > SIZE - 3 || !this.free(x, z) || !this.quiet(x, z, 11)) continue; this.order(e, "move", 0, x, z, true); if (e.path.length) return; } e.back = this.t + 1; }
  /** How far the firelight reaches. Rain makes it smaller. */
  private light() { return K.fireLight * (1 - .35 * this.rain); }
  private spread() {
    const u = this.list(e => isUnit(e) && !e.on);
    for (let i = 0; i < u.length; i++) for (let j = i + 1; j < u.length; j++) { const a = u[i]!, b = u[j]!, r = flies(a) !== flies(b) ? 0 : (radius(a) + radius(b)) * .8, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d >= r) continue; const p = (r - d) * .25, nx = d > .01 ? dx / d : Math.cos(a.id), nz = d > .01 ? dz / d : Math.sin(a.id); if (this.free(a.x - nx * p, a.z - nz * p, a.team, swims(a))) { a.x -= nx * p; a.z -= nz * p; } if (this.free(b.x + nx * p, b.z + nz * p, b.team, swims(b))) { b.x += nx * p; b.z += nz * p; } }
  }
  speed(e: Ent) { const s = e.kind === "dino" ? DINO[e.species].speed : e.kind === "hunter" ? K.hunterSpeed : e.kind === "scout" ? K.scoutSpeed : e.kind === "baby" || e.kind === "child" ? K.babySpeed : K.gathererSpeed; return s * e.genes.quick * (e.hasEgg ? .85 : 1) * (e.rider ? 1.1 : 1) * (e.kind === "dino" && DINO[e.species].prey && !e.auto ? .35 : 1) * (flies(e) ? 1 : 1 - (e.kind !== "dino" && e.kind !== "baby" && this.made[e.team]?.clothes ? 0 : swims(e) ? .5 : (e.kind === "dino" || e.kind === "baby") && DINO[e.species].winter ? 0 : .2) * this.snow); } // cold slows a snake the most
  private walk(e: Ent) {
    e.moving = false; if (e.stuck > 0) return; let left = this.speed(e) * TICK;
    while (left > 0 && e.path.length) { const [x, z] = e.path[0]!, dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz); if (d < .05) { e.path.shift(); continue; } e.dir = Math.atan2(dz, dx); const s = Math.min(left, d), X = e.x + dx / d * s, Z = e.z + dz / d * s; if (!flies(e) && !this.free(X, Z, e.team, swims(e)) && this.free(e.x, e.z, e.team, swims(e))) { e.path = []; e.repath = 0; break; } e.x = X; e.z = Z; left -= s; e.moving = true; }
  }
  /** Walk until within reach of the target. True once there. */
  private approach(e: Ent, t: Ent, reach: number) {
    if (dist(e, t) <= reach) { e.path = []; e.moving = false; e.dir = Math.atan2(t.z - e.z, t.x - e.x); return true; }
    e.repath -= TICK; if (e.repath <= 0 && (!e.path.length || Math.hypot(t.x - e.goalX, t.z - e.goalZ) > 1)) { e.path = this.route(e, t.x, t.z, Math.max(.3, reach - .5)); e.goalX = t.x; e.goalZ = t.z; e.repath = .5; }
    this.walk(e); return false;
  }
  /** Shut out by a wall? Then the wall comes down first. */
  private breakIn(e: Ent) { if (e.path.length || e.moving || e.team === WILD || flies(e)) return false; const w = this.nearest(e, 3.5 + radius(e), o => isWall(o) && o.team !== e.team && o.team !== WILD); if (w) this.order(e, "attack", w.id, e.x, e.z); return !!w; }
  private idle(e: Ent) { this.order(e, "idle"); }
  private nearest(e: { x: number; z: number }, max: number, f: (o: Ent) => boolean) { let b: Ent | undefined, d = max; for (const o of this.ents.values()) { if (o === e || !f(o)) continue; const q = dist(e, o); if (q < d) { d = q; b = o; } } return b; }
  private foe(a: Ent, b: Ent) { return b.team !== a.team && (!b.on || (b.order === "guard" && (a.kind === "hunter" || flies(a)))) && (isUnit(b) || (isBuilding(b) && b.team !== WILD)) && b.kind !== "baby" && b.kind !== "child" && (!flies(b) || a.kind === "hunter" || flies(a)); }

  private unit(e: Ent) {
    e.cool = Math.max(0, e.cool - TICK); e.stuck = Math.max(0, e.stuck - TICK); const own = this.fire(e.team);
    if (own && e.hp < e.max && dist(e, own) < this.light()) e.hp = Math.min(e.max, e.hp + TICK * 2.5);
    if (this.gone && e.team === ENEMY) { this.dropEgg(e); this.walk(e); if (!e.path.length || e.age > e.back) this.remove(e); return; }
    if (e.on) return this.perch(e); if (e.kind === "baby") return this.baby(e, own); if (e.kind === "child") return this.child(e, own);
    if (e.team === WILD) return this.wild(e);
    const t = this.get(e.target);
    switch (e.order) {
      case "idle": {
        e.moving = false; if (e.hasEgg && own) return this.order(e, "return", own.id);
        if (e.kind === "hunter" || e.kind === "dino") { const f = this.nearest(e, e.species === "anky" ? 11 : 6.5, o => this.foe(e, o) && isUnit(o) && (o.team !== WILD || o.order === "attack")); if (f) this.order(e, "attack", f.id, e.x, e.z, true); } return;
      }
      case "move": this.walk(e); if (!e.path.length) this.idle(e); return;
      case "gather": {
        if (t?.kind === "carcass" && t.progress < 1) { this.approach(e, t, RADIUS.carcass + 1.15); return; } // wait beside the body
        const k = t && ripe(t, e.team) ? GIVES[t.kind] : undefined; if (!t || !k) { const want = e.kind === "dino" ? DINO[e.species].gives : e.carry ?? (e.kind === "farmer" ? "food" : "wood"), n = this.nearest(e, 13, o => (e.kind === "hunter" ? o.kind === "carcass" : GIVES[o.kind] === want) && ripe(o, e.team) && can(e, o) && o.left >= 1); if (n) this.order(e, "gather", n.id); else if (e.amount && own) this.order(e, "return", own.id); else this.idle(e); return; }
        if (e.carry !== k) { e.carry = k; e.amount = 0; }
        const by = (t.kind === "farm" ? 1.5 : RADIUS[t.kind] + 1.15) + (e.kind === "dino" ? DINO[e.species].long * .8 : 0); if (!this.approach(e, t, by) && (e.path.length || dist(e, t) > by + .9)) { if (!e.path.length && e.repath < .1) this.idle(e); return; } // someone may have nudged them a little: keep working
        const meat = t.kind === "carcass", q = Math.min(t.left, TICK * (e.kind === "farmer" && !meat ? K.farmerSpeed : 1) * (e.kind === "dino" ? 2.2 : this.made[e.team]?.tools ? 1.25 : 1) * (meat ? K.meatSpeed : k === "food" ? K.gatherFood : k === "wood" ? K.gatherWood : K.gatherStone)); e.work += TICK; e.amount += q; t.left -= q; if (meat) t.age = 0; if (meat && t.pack && (t.left <= 0 || e.amount >= K.meatCarry)) { e.pack = { hide: (e.pack?.hide ?? 0) + t.pack.hide, bone: (e.pack?.bone ?? 0) + t.pack.bone, trophy: t.pack.trophy ?? e.pack?.trophy }; t.pack = null; } if (t.left <= 0 && t.kind !== "farm") { if (t.kind === "tree") this.seeds(e.team, "tree", K.seedsPerTree, t); this.remove(t); } /* used up is gone for good: only farms go on, and what you plant */ if (t.kind === "berry") { const n = this.picked[e.team]! + q; this.picked[e.team] = n % K.berriesPerSeed; if (n >= K.berriesPerSeed) this.seeds(e.team, "berry", 1, t); }
        if (e.amount >= (meat ? K.meatCarry : K.carry * (e.kind === "dino" ? 3 : 1)) && own) { const id = t.id; this.order(e, "return", own.id); e.home = id; } return;
      }
      case "return": {
        if (!own) return this.idle(e); if (!this.approach(e, own, 2.5)) return;
        if (e.hasEgg) { e.hasEgg = false; own.eggs.push({ ...e.held!, left: K.hatchTime }); if (e.team === PLAYER) this.stats.stolen++; this.events.push({ t: "save", x: own.x, z: own.z, team: e.team, text: e.team === PLAYER ? `${DINO[e.held!.species].name} egg safe by the fire` : undefined }); }
        if (e.pack) { const p = e.pack, q = this.stuff[e.team]!; e.pack = null; q.hide += p.hide; q.bone += p.bone; if (e.team === PLAYER && e.kind !== "scout") this.hunted++; if (p.tree) this.seeds(e.team, "tree", p.tree, own); if (p.berry) this.seeds(e.team, "berry", p.berry, own); for (const [n, w] of [[p.hide, "hide"], [p.bone, "bone"]] as const) if (n) this.events.push({ t: "stuff", x: own.x, z: own.z, team: e.team, n, text: undefined, res: w === "hide" ? "food" : "stone", who: w === "hide" ? 0 : 1 }); if (p.trophy && e.team === PLAYER && !this.trophies.includes(p.trophy)) { this.trophies.push(p.trophy); this.events.push({ t: "made", x: own.x, z: own.z, team: PLAYER, text: p.trophy === "rex" ? "T. rex trophy: your whole tribe hits 10% harder" : "Titanoboa trophy: your whole tribe takes 10% less damage" }); } }
        if (e.kind === "hunter") { if (e.carry) { this.res[e.team]![e.carry] += Math.round(e.amount); this.events.push({ t: "gain", x: own.x, z: own.z, team: e.team, res: e.carry, n: Math.round(e.amount) }); e.amount = 0; e.carry = null; } const c = this.get(e.home); e.home = 0; if (c?.kind === "carcass") return this.order(e, "gather", c.id); if (e.hunts) { const n = this.nearest(e, 24, o => o.kind === "dino" && o.team === WILD && !!DINO[o.species].prey); if (n) return this.order(e, "attack", n.id); e.hunts = false; } return this.idle(e); }
        if (e.carry) { this.res[e.team]![e.carry] += Math.round(e.amount); this.events.push({ t: "gain", x: own.x, z: own.z, team: e.team, res: e.carry, n: Math.round(e.amount) }); e.amount = 0; const back = e.home; e.home = 0; if (back && gives(e, e.carry)) { const c = e.carry; this.order(e, "gather", back); e.carry = c; return; } } if (e.kind === "scout" && e.hunts) { e.back = 0; return this.order(e, "explore"); } return this.idle(e);
      }
      case "explore": return this.explorer(e, own);
      case "plant": {
        const p = this.plots.filter(p => p.team === e.team).sort((a, b) => dist(a, e) - dist(b, e))[0]; if (!p) return this.resume(e);
        if (dist(p, e) > 1.25 && !e.work) { if (!e.path.length) { e.path = this.route(e, p.x, p.z, 1.1); if (!e.path.length && dist(p, e) > 2) { this.plots.splice(this.plots.indexOf(p), 1); this.events.push({ t: "msg", x: p.x, z: p.z, text: "Nobody can reach that place" }); return; } } this.walk(e); if (e.path.length || dist(p, e) > 2) return; }
        e.path = []; e.moving = false; e.dir = Math.atan2(p.z - e.z, p.x - e.x); e.work += TICK; if (e.work < K.plantTime / (e.kind === "farmer" ? 2 : 1)) return; if (this.list(o => isUnit(o) && !flies(o) && dist(o, p) < .75).length && e.work < 6) return; // wait until nobody stands there
        e.work = 0; this.plots.splice(this.plots.indexOf(p), 1); if (!this.canPlant(p.x, p.z, p) || this.bag[e.team]![p.seed] < 1) return; this.bag[e.team]![p.seed]--;
        this.add(p.seed, WILD, p.x, p.z, { progress: .02 }); if (e.team === PLAYER) this.planted++; this.events.push({ t: "plant", x: p.x, z: p.z, team: e.team, seed: p.seed }); return;
      }
      case "steal": {
        const has = t && (t.kind === "egg" || t.eggs.length); if (!t || !has || e.hasEgg) return this.idle(e);
        if (!this.approach(e, t, RADIUS[t.kind] + 1.0)) { if (e.team === ENEMY) this.breakIn(e); return; } e.work += TICK; if (e.work < 1.2) return;
        e.held = t.kind === "egg" ? t.held : t.eggs.pop()!; if (t.kind === "egg") this.remove(t); e.hasEgg = true; e.carry = null; e.amount = 0; this.events.push({ t: "steal", x: e.x, z: e.z, team: e.team });
        if (t.team === PLAYER) { this.stats.lostEggs++; this.events.push({ t: "msg", x: e.x, z: e.z, text: "They stole an egg! Catch the thief" }); } if (own) this.order(e, "return", own.id); return;
      }
      case "tame": {
        if (!t || t.team !== WILD || t.kind !== "baby") return this.idle(e); if (!this.approach(e, t, 1.3)) return; e.work += TICK; if (e.work < K.tameTime) return;
        if (this.res[e.team]!.food >= K.tameFood && this.pop(e.team) < this.cap(e.team)) { this.res[e.team]!.food -= K.tameFood; t.team = e.team; t.age = 0; if (e.team === PLAYER) this.stats.tamed++; this.events.push({ t: "tame", x: t.x, z: t.z, team: e.team, species: t.species }); } return this.idle(e);
      }
      case "build": {
        if (t?.kind === "farm" && t.progress >= 1) return this.order(e, "gather", t.id); if (!t || t.progress >= 1) { const n = this.nearest(e, 12, o => o.team === e.team && isBuilding(o) && o.progress < 1); if (n) this.order(e, "build", n.id); else this.idle(e); return; }
        if (!this.approach(e, t, RADIUS[t.kind] + 1.3)) return; e.work += TICK; const pace = TICK / (BUILD[t.kind] ?? 12); t.progress = Math.min(1, t.progress + pace); t.hp = Math.min(t.max, t.hp + t.max * pace); if (t.progress >= 1) this.events.push({ t: "built", x: t.x, z: t.z, team: t.team, kind: t.kind }); return;
      }
      case "ride": {
        if (!t || t.team !== e.team || t.rider || (!t.saddle && this.saddles[e.team]! < 1)) return this.idle(e); if (!this.approach(e, t, radius(t) + 1.1)) return; if (!t.saddle) { t.saddle = true; this.saddles[e.team]!--; }
        e.on = t.id; t.rider = e.id; e.wind = 0; this.events.push({ t: "mount", x: t.x, z: t.z, team: e.team }); return;
      }
      case "guard": {
        if (!t || t.team !== e.team || t.progress < 1) return this.idle(e); if (this.crew(t).length > 1) { if (e.team === PLAYER) this.events.push({ t: "msg", x: t.x, z: t.z, text: "This tower is full" }); return this.idle(e); }
        if (!this.approach(e, t, RADIUS.tower + 1.2)) return; e.on = t.id; e.wind = 0; this.events.push({ t: "mount", x: t.x, z: t.z, team: e.team }); return;
      }
      case "family": case "breed": { // a pair meets at the tent or the pen, and both must stay until it is done
        const m = this.get(e.mate); if (!t || !m || m.mate !== e.id || m.order !== e.order || (e.order === "breed" && t.eggs.length)) return this.resume(e);
        if (!this.approach(e, t, RADIUS[t.kind] + 1.5 + radius(e) * .6) || e.id > m.id || dist(m, t) > RADIUS[t.kind] + 1.8 + radius(e) * .6) return; e.work += TICK; if (e.work < (e.order === "family" ? K.familyTime : K.breedTime)) return;
        const family = e.order === "family", ok = this.pop(e.team) <= this.cap(e.team) && !this.pay(e.team, COST[family ? "child" : "egg"]!); if (ok && family) this.birth(e.team, e.x, e.z, e.adopt ? [] : e.girl ? [e.who, m.who] : [m.who, e.who]); if (ok && !family) this.lay(t, e, m);
        this.resume(e); this.resume(m); return;
      }
      case "attack": {
        if (!t || !this.foe(e, t)) { e.wind = 0; const c = e.kind === "hunter" && e.team === PLAYER && !this.nearest(e, 10, o => this.foe(e, o) && isUnit(o) && (o.team !== WILD || o.order === "attack")) && this.nearest(e, 9, o => o.kind === "carcass"); return c ? this.order(e, "gather", c.id) : this.idle(e); } // after a hunt, the meat comes home too
        if (e.auto && dist(e, { x: e.goalX, z: e.goalZ }) > 14) return this.idle(e); this.fight(e, t); return;
      }
    }
  }
  /** A scout walks to the edge of the dark, looks around, and goes on. Three empty places in a row, or one find, and it is time to go home. */
  private explorer(e: Ent, own?: Ent) {
    if (!own) return this.idle(e); if (e.work > 0) { e.moving = false; e.work += TICK; if (e.work < K.searchTime) return; e.work = 0; e.auto = false; if (this.find(e) || ++e.back >= 3) return this.order(e, "return", own.id); }
    if (e.path.length) return this.walk(e); if (e.auto) { e.work = TICK; return; } // it got there
    let tries = 0; for (let k = 0; k < 120 && tries < 14; k++) { const a = this.rr(0, 6.28), d = this.rr(6, 14 + k * .5), x = e.x + Math.cos(a) * d, z = e.z + Math.sin(a) * d; if (!this.free(x, z) || this.knows({ x, z }) || !this.quiet(x, z, 10) || this.list(o => o.kind === "fire" && o.team !== e.team && dist(o, { x, z }) < 14).length) continue; tries++; const p = this.route(e, x, z, .5); if (p.length) { e.path = p; e.auto = true; return; } }
    if (e.back) return this.order(e, "return", own.id); e.hunts = false; if (e.team === PLAYER) this.events.push({ t: "msg", x: e.x, z: e.z, text: `${this.people[e.who]?.name} found no more dark land to explore here` }); this.order(e, "return", own.id);
  }
  /** What a scout finds: food, wood, stone, seeds, hides, bones or even an egg. */
  private find(e: Ent) {
    if (this.rand() > K.findChance) return false; const r = this.rand(), n = 15 + (this.rand() * 5 | 0) * 5, name = this.people[e.who]?.name ?? "Your scout"; let what = "";
    if (r < .36) { e.carry = r < .12 ? "food" : r < .24 ? "wood" : "stone"; e.amount = n; what = `${n} ${e.carry}`; } else if (r < .54) { e.pack = { hide: 0, bone: 0, tree: 3 }; what = "3 tree seeds"; } else if (r < .68) { e.pack = { hide: 0, bone: 0, berry: 2 }; what = "2 berry seeds"; } else if (r < .79) { e.pack = { hide: 2, bone: 0 }; what = "2 hides"; } else if (r < .9) { e.pack = { hide: 0, bone: 2 }; what = "2 bones"; }
    else { const s = (["raptor", "trike", "galli", "para", "anky", "theri", "ptera"] as const)[this.rand() * 7 | 0]!; e.held = { left: 0, species: s }; e.hasEgg = true; what = `a lost ${DINO[s].name} egg`; }
    if (e.team === PLAYER) this.events.push({ t: "msg", x: e.x, z: e.z, text: `${name} found ${what}` }); return true;
  }
  /** On a saddle or a tower: goes along, and throws spears at whatever comes near. */
  private perch(e: Ent) {
    const m = this.get(e.on); if (!m || m.team !== e.team) return this.idle(e); const guard = e.order === "guard"; e.moving = m.moving && !guard; e.x = m.x + (guard ? this.crew(m)[0] === e ? -.42 : .42 : 0); e.z = m.z; if (!guard && e.wind <= 0) e.dir = m.dir;
    const reach = K.hunterRange + (guard ? K.towerRange : .4), aim = this.get(m.target), ok = (o: Ent) => this.foe(e, o) && dist(e, o) < reach + radius(o); const t = !guard && m.order === "attack" && aim && ok(aim) ? aim : this.nearest(e, reach + 1.5, o => ok(o) && isUnit(o) && (o.team !== WILD || o.order === "attack"));
    if (e.wind > 0) { e.wind -= TICK; if (e.wind > 0) return; e.wind = 0; e.cool = K.attackEvery - K.windUp; if (t) { this.events.push({ t: "throw", x: e.x, z: e.z, x2: t.x, z2: t.z, h: guard ? 4.1 : 2.6 }); this.hurt(t, this.power(e), e); } return; }
    if (t) { e.dir = Math.atan2(t.z - e.z, t.x - e.x); if (e.cool <= 0) e.wind = K.windUp; }
  }
  /** How hard a person hits, with what the tribe has made. */
  private power(e: Ent) { return (e.kind === "hunter" ? K.hunterDamage * (this.made[e.team]?.spears ? 1.3 : 1) : K.gathererDamage) * (e.team === PLAYER && this.trophies.includes("rex") ? 1.1 : 1); }
  private fight(e: Ent, t: Ent) {
    const reach = radius(t) + (e.kind === "dino" ? DINO[e.species].long : 0) + (e.kind === "hunter" ? K.hunterRange : K.meleeRange) - (e.kind === "hunter" ? .4 : 0);
    if (e.wind > 0) { // the hit lands at the end of the wind-up, when the picture shows it
      e.moving = false; e.dir = Math.atan2(t.z - e.z, t.x - e.x); e.wind -= TICK; if (e.wind > 0) return; e.wind = 0; e.cool = K.attackEvery - K.windUp;
      if (dist(e, t) > reach + 1.2) return; const D = DINO[e.species], beast = e.kind === "dino", d = (beast ? D.power * (e.team === WILD ? K.wildPower : 1) * e.genes.size * (D.winter ? 1 + .25 * this.snow : 1) * (e.team === PLAYER && this.trophies.includes("rex") ? 1.1 : 1) : this.power(e)) * (isWall(t) ? beast ? D.wall : .4 : (t.kind === "hut" || t.kind === "tower") && beast && D.wall > 1 ? 2 : 1);
      if (e.kind === "hunter") this.events.push({ t: "throw", x: e.x, z: e.z, x2: t.x, z2: t.z }); this.hurt(t, d, e); if (beast && D.swims && t.hp > 0 && isUnit(t) && !flies(t) && radius(t) < 1.1) { if (t.stuck <= 0) this.events.push({ t: "hold", x: t.x, z: t.z, team: t.team, text: t.team === PLAYER ? `Titanoboa is holding ${this.people[t.who]?.name ?? `your ${DINO[t.species].name}`}! Attack it` : undefined }); t.stuck = 1.4; } return; // held until it dies or lets go
    }
    if (!this.approach(e, t, reach)) { if (!isWall(t)) this.breakIn(e); } else if (e.cool <= 0) e.wind = K.windUp;
  }
  hurt(t: Ent, d: number, by?: Ent) {
    if (t.kind === "dino") d *= DINO[t.species].armor ?? 1; else if (isUnit(t)) d *= (this.made[t.team]?.armor ? .75 : 1) * (t.on ? .6 : 1); if (t.team === PLAYER && isUnit(t) && this.trophies.includes("boa")) d *= .9; t.hp -= d; this.events.push({ t: "hit", x: t.x, z: t.z, team: t.team, kind: t.kind, by: by?.kind, species: by?.species });
    if (t.kind === "dino" && DINO[t.species].prey && t.hp > 0) { if (by) this.bolt(t, by); return; } if (by?.on) by = this.get(by.on) ?? by; // hit back at the dinosaur or the tower, not the one on top
    if (by && t.hp > 0 && !t.on && (t.kind === "hunter" || t.kind === "dino") && this.foe(t, by) && (t.order === "idle" || (t.order === "attack" && !isUnit(this.get(t.target) ?? t)))) this.order(t, "attack", by.id, t.x, t.z, true);
    if (t.order === "explore" && t.hp > 0) { const f = this.fire(t.team); if (f) this.order(t, "return", f.id); } // a scout runs home when something bites
    if (t.hp > 0) return; this.events.push({ t: "die", x: t.x, z: t.z, team: t.team, kind: t.kind, species: t.species, who: t.who }); this.dropEgg(t); if (t.kind === "dino" && t.team !== PLAYER) { const D = DINO[t.species], n = t.genes.size; this.add("carcass", WILD, t.x, t.z, { progress: 0, species: t.species, genes: t.genes, dir: t.dir, left: D.meat * n, hp: D.meat * n, max: D.meat * n, pack: { hide: D.hide, bone: D.bone, trophy: D.boss && t.team === WILD ? t.species : undefined } }); } else if (t.pack) this.add("carcass", WILD, t.x, t.z, { progress: 0, species: "dryo", dir: t.dir, left: 5, hp: 5, max: 40, pack: t.pack }); const p = this.people[t.who]; if (p) p.died = this.t;
    if (isPerson(t) && t.team === PLAYER && this.folk(PLAYER) < 2) { this.over = "lose"; this.why = "people"; } // it takes two to go on
    if (t.kind === "gatherer" && t.team === ENEMY && !this.list(e => e.team === ENEMY && e.kind === "gatherer" && e.hp > 0).length) this.leave(by?.team === PLAYER);
    if (t.kind === "fire") { this.over = t.team === PLAYER ? "lose" : "win"; if (t.team === ENEMY) this.loot(); }
    if (t.kind === "hut" && by && by.team < 2) { this.res[by.team]!.food += 40; this.res[by.team]!.wood += 30; if (by.team === PLAYER) this.events.push({ t: "msg", x: t.x, z: t.z, text: "Tent raided: +40 food, +30 wood" }); }
    this.remove(t);
  }
  private dropEgg(e: Ent) { if (!e.hasEgg) return; e.hasEgg = false; this.add("egg", WILD, e.x, e.z, { held: e.held }); }
  private wild(e: Ent) {
    if (DINO[e.species].prey) return this.graze(e); if (e.den && this.sky !== "snow" && this.snow < .4) { // the snow is melting: the pack goes home
      if (!e.back) { e.back = this.t + 22; e.wind = 0; const l = e.x, t = e.z, r = SIZE - e.x, b = SIZE - e.z, m = Math.min(l, t, r, b); e.path = this.route(e, m === l ? 1.5 : m === r ? SIZE - 1.5 : e.x, m === t ? 1.5 : m === b ? SIZE - 1.5 : e.z, 1); } this.walk(e); if (!e.path.length || this.t > e.back) this.remove(e); return;
    }
    const roam = swims(e) ? this.rain : 0, n: { x: number; z: number } | undefined = this.get(e.home) ?? e.den, safe = (o: { x: number; z: number }) => [0, 1].some(k => { const f = this.fire(k); return f && dist(o, f) < this.light(); });
    if (e.order === "attack") { // chases a thief furthest, but fears the firelight
      const t = this.get(e.target); if (!t || !this.foe(e, t) || safe(t) || (n && dist(e, n) > K.guardChase * (t.hasEgg ? 1.6 : 1 + .4 * roam))) { e.wind = 0; return n ? this.order(e, "move", 0, n.x + this.rr(-1.8, 1.8), n.z + 1.6) : this.idle(e); } return this.fight(e, t);
    }
    const thief = n && this.nearest(e, 14, o => o.team !== WILD && o.hasEgg && !safe(o) && this.foe(e, o)); const t = thief ?? (n && this.nearest(n, DINO[e.species].boss ? 9 + 5 * roam : e.den ? 9 : K.guardSight, o => o.team !== WILD && grown(o) && this.foe(e, o)));
    if (t) return this.order(e, "attack", t.id); if (e.order === "move") { this.walk(e); if (!e.path.length) this.idle(e); return; }
    e.moving = false; if (n && this.rand() < TICK * .2) this.order(e, "move", 0, n.x + this.rr(-2.6, 2.6), n.z + this.rr(-2.4, 2.6));
  }
  private baby(e: Ent, own?: Ent) {
    if (e.team === WILD) { const f = this.get(e.home); if (e.age > K.babyStays) { this.events.push({ t: "msg", x: e.x, z: e.z, text: "A wild baby ran away" }); return this.remove(e); } if (f && !e.path.length && this.rand() < TICK * .5) e.path = this.route(e, f.x + this.rr(-4, 4), f.z + this.rr(-4, 4), .5); this.walk(e); return; }
    const p = this.nearest(e, 99, o => o.kind === "pen" && o.team === e.team && o.progress >= 1) ?? own; if (p && dist(e, p) > RADIUS[p.kind] + 1.6) this.approach(e, p, RADIUS[p.kind] + 1.4); else e.moving = false;
    if (e.age > K.growTime) { this.events.push({ t: "grow", x: e.x, z: e.z, team: e.team, kind: "dino", species: e.species }); this.remove(e); const hp = DINO[e.species].hp * e.genes.size; this.add("dino", e.team, e.x, e.z, { dir: e.dir, species: e.species, genes: e.genes, hp, max: hp }); }
  }
  private resume(e: Ent) { e.mate = 0; const b = this.get(e.back); if (b && GIVES[b.kind] && gives(e, GIVES[b.kind])) this.order(e, "gather", b.id); else this.idle(e); }
  /** Girl or boy is a coin toss, but never more than three of the same in a row. */
  private birth(team: number, x: number, z: number, from: number[] = []) {
    const gen = from.length ? 1 + Math.max(...from.map(i => this.people[i]?.gen ?? 0)) : Math.max(1, ...this.list(e => e.team === team && e.who >= 0).map(e => this.people[e.who]!.gen)); // someone who joins is as old as the youngest
    let girl = this.rand() < .5; const run = this.luck[team]!; if (run >= 3) girl = false; if (run <= -3) girl = true; this.luck[team] = girl ? Math.max(1, run + 1) : Math.min(-1, run - 1);
    const own = team === PLAYER, who = own ? this.join(girl, from[0], from[1], undefined, gen) : -1, name = this.people[who]?.name; this.add("child", team, x, z, { girl, who }); this.events.push({ t: "born", x, z, team, kind: "child", text: !own ? undefined : from.length ? `A ${girl ? "girl" : "boy"} was born: ${name}` : `${name}, a ${girl ? "girl" : "boy"} from another tribe, joined you` });
  }
  private lay(pen: Ent, a: Ent, b: Ent) { // the young one lands between its parents, a little better or worse
    const mix = (k: keyof Genes, wide: number, lo: number, hi: number, up = 0) => Math.max(lo, Math.min(hi, (a.genes[k] + b.genes[k]) / 2 + up + this.rr(-wide, wide)));
    const genes = { size: mix("size", .08, .8, 1.35, .02), quick: mix("quick", .08, .8, 1.35, .02), tint: mix("tint", .4, -1, 1) }; if (DINO[a.species].winter) { const x = pen.x, z = pen.z + RADIUS.pen + .6; this.add("baby", pen.team, x, z, { home: pen.id, species: a.species, genes }); this.events.push({ t: "hatch", x, z, team: pen.team, kind: "pen", species: a.species }); return; } pen.eggs.push({ left: K.hatchTime, species: a.species, genes }); this.events.push({ t: "save", x: pen.x, z: pen.z, team: pen.team, text: pen.team === PLAYER ? `Your ${DINO[a.species].name} pair laid an egg` : undefined });
  }
  private child(e: Ent, own?: Ent) {
    if (e.age > K.childGrow) { const n = (k: Job) => this.list(q => q.team === e.team && q.kind === k).length, less = n("gatherer") - n("hunter"), kind: Job = less < 0 || (!less && this.rand() < .5) ? "gatherer" : "hunter"; /* they start with the job that has fewer people */ this.events.push({ t: "grow", x: e.x, z: e.z, team: e.team, kind, who: e.who }); const p = this.people[e.who]; if (p) { p.grown = true; p.job = kind; } this.remove(e); this.add(kind, e.team, e.x, e.z, { dir: e.dir, who: e.who, girl: e.girl }); return; }
    if (own && !e.path.length && this.rand() < TICK * .4) e.path = this.route(e, own.x + this.rr(-4, 4), own.z + this.rr(-4, 4), .5); this.walk(e);
  }
  private building(e: Ent) {
    if (e.kind === "farm") { if (e.progress >= 1) e.left = Math.min(K.farmHolds, e.left + TICK * K.farmGrows * this.growth(e)); return; }
    const slow = 1 - .5 * (e.kind === "fire" ? this.rain : this.snow); // eggs by the fire mind the rain, eggs in a pen mind the snow
    for (let i = e.eggs.length - 1; i >= 0; i--) {
      const egg = e.eggs[i]!; egg.left -= TICK * slow; if (egg.left > 0) continue; e.eggs.splice(i, 1); const pen = e.kind === "pen", x = e.x + (pen ? 0 : 2), z = e.z + (pen ? RADIUS.pen + .6 : 1.4), wild = { size: this.rr(.9, 1.12), quick: this.rr(.9, 1.12), tint: this.rr(-.6, .6) };
      this.stats.hatched += e.team === PLAYER ? 1 : 0; this.events.push({ t: "hatch", x, z, team: e.team, kind: e.kind, species: egg.species }); const { species } = egg, genes = egg.genes ?? wild; if (e.team === PLAYER) this.add("baby", pen ? e.team : WILD, x, z, { home: e.id, species, genes }); else this.add("dino", e.team, x, z, { species });
    }
  }
  // ---- the other tribe
  /** Offline, a beaten tribe gives up everything. Online raids between players should only take a part. */
  private loot() { const l = this.res[ENEMY]!, r = this.res[PLAYER]!, f = this.fire(PLAYER); r.food += l.food; r.wood += l.wood; r.stone += l.stone; this.res[ENEMY] = { food: 0, wood: 0, stone: 0 }; const b = this.bag[ENEMY]!; this.bag[PLAYER]!.tree += b.tree; this.bag[PLAYER]!.berry += b.berry; b.tree = b.berry = 0; return { ...l, home: f }; }
  /** Without gatherers they cannot live here: everything they built goes, and they walk off the map. */
  private leave(raided: boolean) {
    this.gone = true; const f = this.fire(ENEMY); this.events.push({ t: "msg", x: f?.x ?? 0, z: f?.z ?? 0, text: "The other tribe lost its last gatherer and is leaving" });
    if (raided) { const l = this.loot(), eggs = this.list(e => e.team === ENEMY && isBuilding(e)).flatMap(e => e.eggs), n = eggs.length; eggs.forEach((g, i) => l.home?.eggs.push({ ...g, left: K.hatchTime + i * 12 })); this.events.push({ t: "msg", x: 0, z: 0, text: `You took everything: ${l.food} food, ${l.wood} wood, ${l.stone} stone${n ? `, ${n} egg${n > 1 ? "s" : ""}` : ""}` }); }
    for (const e of this.list(e => e.team === ENEMY)) { if (isBuilding(e)) { this.events.push({ t: "die", x: e.x, z: e.z, team: ENEMY, kind: e.kind }); this.remove(e); } }
    for (const e of this.list(e => e.team === ENEMY && e.hp > 0)) { this.order(e, "move", 0, Math.max(2, Math.min(SIZE - 2, e.x + (e.x - SIZE / 2) * 3)), Math.max(2, Math.min(SIZE - 2, e.z + (e.z - SIZE / 2) * 3))); e.back = e.age + 40; }
  }
  /** Little by little they put up a wall that faces you, with a gate in the middle. */
  private palisade(f: Ent, mine: Ent) {
    if (this.t < 150) return; const a0 = Math.atan2(mine.z - f.z, mine.x - f.x), gatherers = this.list(e => e.team === ENEMY && e.kind === "gatherer" && e.order === "idle"); if (!gatherers.length) return; let first: Ent | undefined, n = 0;
    for (let i = 0; i < 26 && n < 3; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .095, x = Math.floor(f.x + Math.cos(a) * 10.5) + .5, z = Math.floor(f.z + Math.sin(a) * 10.5) + .5; if (Math.hypot(x - f.x, z - f.z) < 9 || !this.canBuild("wall", x, z)) continue; const gate = i === 0 && this.canBuild("gate", x, z, Math.abs(Math.cos(a0)) > .7, ENEMY); const w = this.add(gate ? "gate" : "wall", ENEMY, x, z, { progress: .01, turn: Math.abs(Math.cos(a0)) > .7 }); w.hp = 10; first ??= w; n++; }
    if (first) this.order(gatherers[0]!, "build", first.id);
  }
  private tribe() {
    const f = this.fire(ENEMY), mine = this.fire(PLAYER); if (!f || !mine) return;
    this.enemyTrain -= TICK; if (this.enemyTrain <= 0) { // they grow by having children too
      this.enemyTrain = K.tribeTrain; this.palisade(f, mine); const own = this.list(e => e.team === ENEMY), gatherers = own.filter(e => e.kind === "gatherer"), tents = own.filter(e => e.kind === "hut"), home = tents.find(e => e.progress >= 1);
      if (this.pop(ENEMY) >= this.cap(ENEMY)) { const half = tents.find(e => e.progress < 1); if (half) this.order(gatherers[0]!, "build", half.id); else if (tents.length < 4) find: for (let r = 5; r < 12; r += .7) for (let a = 0; a < 6.3; a += .4) { const x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r; if (this.canBuild("hut", x, z)) { this.order(gatherers[0]!, "build", this.add("hut", ENEMY, x, z, { progress: .01 }).id); break find; } } }
      else if (this.t > 420 && !own.some(e => e.kind === "tower") && gatherers.length) { const a0 = Math.atan2(mine.z - f.z, mine.x - f.x); find: for (let r = 6; r < 9; r += .7) for (const da of [0, .3, -.3, .6, -.6, 1, -1]) { const x = f.x + Math.cos(a0 + da) * r, z = f.z + Math.sin(a0 + da) * r; if (this.canBuild("tower", x, z)) { this.order(gatherers[0]!, "build", this.add("tower", ENEMY, x, z, { progress: .01 }).id); break find; } } }
      else if (home && own.some(e => e.kind === "hunter") && this.pop(ENEMY) < 4 + this.t / K.tribeGrow) this.birth(ENEMY, home.x, home.z + RADIUS.hut + .5);
    }
    const hunters = this.list(e => e.team === ENEMY && e.kind === "hunter"), tower = this.list(e => e.team === ENEMY && e.kind === "tower")[0]; if (this.t > 1000) this.made[ENEMY]!.spears = true; if (this.t > 1500) this.made[ENEMY]!.armor = true; // they get better gear too
    if (tower && tower.progress >= 1 && hunters.length > 2 && !hunters.some(e => e.order === "guard")) { const g = hunters.find(e => e.order === "idle"); if (g) this.order(g, "guard", tower.id); }
    if (!this.warned && this.nextRaid < 40 && this.list(e => e.team === PLAYER && e.kind === "tower" && this.crew(e).length > 0).length && this.list(e => e.team === ENEMY && e.kind === "hunter").length) { this.warned = true; const a = Math.atan2(f.z - mine.z, f.x - mine.x), way = ["east", "south east", "south", "south west", "west", "north west", "north", "north east"][(Math.round(a / (Math.PI / 4)) + 8) % 8]!; this.events.push({ t: "msg", x: mine.x, z: mine.z, text: `Your lookout sees raiders getting ready in the ${way}. About 40 seconds left` }); }
    if (!this.warned && this.nextRaid < 25 && this.list(e => e.team === PLAYER && e.kind === "dino" && e.species === "para").length) { this.warned = true; this.events.push({ t: "msg", x: mine.x, z: mine.z, text: "Your Parasaurolophus hears raiders. Get ready!" }); }
    this.nextRaid -= TICK;
    if (this.nextRaid <= 0) {
      this.nextRaid = K.raidEvery; this.warned = false; const h = this.list(e => e.team === ENEMY && (e.kind === "hunter" || e.kind === "dino") && e.order === "idle"), all = this.list(e => e.team === ENEMY && e.kind === "hunter"); if (all.length && all.every(e => h.includes(e))) h.splice(h.indexOf(all[0]!), 1); h.splice(1 + this.wave++); /* the first raid is a single raider */ if (!h.length) return; // one hunter always stays home
      this.events.push({ t: "raid", x: mine.x, z: mine.z, text: "Raiders are coming!" }); const loot = mine.eggs.length ? mine : this.list(e => e.team === PLAYER && e.kind === "pen" && e.eggs.length > 0)[0]; h.forEach((e, i) => this.order(e, i === 0 && e.kind === "hunter" && loot ? "steal" : "attack", loot && i === 0 && e.kind === "hunter" ? loot.id : mine.id));
    }
    for (const e of this.ents.values()) if (e.team === ENEMY && e.order === "attack" && !e.auto && this.get(e.target)?.kind === "fire" && e.wind <= 0) { const u = this.nearest(e, 6, o => o.team === PLAYER && this.foe(e, o) && (grown(o) || (o.kind === "tower" && this.crew(o).length > 0))); if (u) this.order(e, "attack", u.id); }
    for (const e of this.ents.values()) if (e.team === ENEMY && e.order === "idle" && (e.kind === "hunter" || e.kind === "dino")) { if (dist(e, mine) < 20 && !e.hasEgg) this.order(e, "attack", mine.id); else if (dist(e, f) > 7 && this.free(f.x, f.z + 3.4)) this.order(e, "move", 0, f.x + this.rr(-3, 3), f.z + 3.4); }
  }
}
