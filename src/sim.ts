// The rules of the game. No graphics, no clock and no Math.random in here,
// so a server can run this same file later.
import { K, COST, BUILD, DINO, MAKE, type Cost, type Item, type Species } from "./constants.ts";

import { CH, Earth, HOME, OLD, OLD_AT, SIZE, WIDE, dice, type Land, type Site } from "./land.ts";

/** Raise this when an old saved world can no longer be opened. 2 was the last one with a small map: those are moved into the endless land. */
const SAVE = 3;
export { SIZE, CH, type Land };
export type Sky = "sun" | "rain" | "snow";
export const TICK = 1 / 20;
export type Res = "food" | "wood" | "stone";
export type Kind = "gatherer" | "hunter" | "farmer" | "scout" | "fisher" | "guard" | "shaman" | "dino" | "baby" | "child" | "tree" | "berry" | "rock" | "fire" | "hut" | "pen" | "wall" | "gate" | "farm" | "tower" | "carcass" | "nest" | "egg";
/** What a grown person does. Anyone can do any of these, and can change at any time. */
export type Job = "gatherer" | "hunter" | "farmer" | "scout" | "fisher" | "guard" | "shaman";
export const JOBS: Job[] = ["gatherer", "hunter", "farmer", "scout", "fisher", "guard", "shaman"];
/** Jobs you can choose. Nobody can choose to be a shaman: some children grow up as one. */
export const CHOICES = JOBS.filter(j => j !== "shaman");
export type { Species, Item };
export type Building = "hut" | "pen" | "wall" | "gate" | "farm" | "tower";
/** You are 0 and wild animals are 2. Every other number is another tribe. */
export const PLAYER = 0, WILD = 2;
/** Does this belong to another tribe? */
export const rival = (e: { team: number }) => e.team !== PLAYER && e.team !== WILD;
/** Another tribe. When nobody is near, everything they have is kept in asleep. */
export type Tribe = { team: number; name: string; x: number; z: number; train: number; gone: boolean; asleep?: Ent[] };
/** One square piece of the land. grid: 0 free, 1 water, 2 blocked, 3 and up a gate that only opens for that tribe. When nobody is near, everything on it is kept in asleep. */
type Piece = { /** From before the water was a river. */ old?: boolean; /** Shallow water you can walk through. */ ford?: Uint8Array; grid: Uint8Array; wet: Uint8Array; seen: Uint8Array; made: boolean; asleep?: Ent[]; /** When someone was last near. */ t: number };
const TRIBES = ["Ash", "Flint", "Thorn", "Red Clay", "Black Fern", "Owl", "Marsh", "Long Tooth", "Cold Stone", "Smoke", "Antler", "Mud", "Raven", "Tusk", "Pale Moon", "Reed"] as const;
/** What you can plant from the bag. */
export type Seed = "tree" | "berry";
export type Plot = { x: number; z: number; seed: Seed; team: number };
/** Hides and bones from a hunt, and the head or skin of a giant. */
export type Pack = { hide: number; bone: number; trophy?: Species; /** Seeds a scout found. */ tree?: number; berry?: number };
type OrderType = "fish" | "ritual" | "haul" | "hide" | "explore" | "ride" | "guard" | "plant" | "idle" | "move" | "gather" | "return" | "attack" | "steal" | "tame" | "build" | "family" | "breed";
/** What a dinosaur passes on: 1 is normal, and tint goes from ash (-1) to rust (1). */
export type Genes = { size: number; quick: number; tint: number };
export type Egg = { left: number; species: Species; genes?: Genes };
/** Everyone who ever lived in your tribe, so the family tree can remember them. */
export type Person = { name: string; girl: boolean; mum: number; dad: number; born: number; died: number; grown: boolean; /** Founders are 0, their children 1, and so on. */ gen: number; /** Their latest job. Children have none yet. */ job?: Job; /** The last night they had a child. */ night?: number; /** How much better they are at their job: .1 is 10%. */ skill?: number };
export type Ent = {
  id: number; kind: Kind; team: number; x: number; z: number; hp: number; max: number; dir: number;
  order: OrderType; target: number; path: [number, number][]; repath: number; goalX: number; goalZ: number;
  carry: Res | null; amount: number; hasEgg: boolean; work: number;
  cool: number; wind: number; /** Seconds it is still held by the giant snake. */ stuck: number; /** Where a wolf pack hunts. Wolves have no nest. */ den?: { x: number; z: number }; moving: boolean; age: number;
  species: Species; held: Egg | null; who: number; turn: boolean; /** Which way a building looks, in quarter turns. */ face?: number; /** How far the spikes on a wall are done, from 0 to 1. Without a number it has none. */ spikes?: number;
  eggs: Egg[]; mate: number; back: number; girl: boolean; genes: Genes; progress: number; left: number; home: number; variant: number; auto: boolean;
  /** The dinosaur it rides, the tower it stands on or the tent it is in. */ on: number; rider: number; saddle: boolean; pack: Pack | null; /** Goes on hunting until told to stop. */ hunts: boolean; /** You gave an order in a raid, at night or in bad weather, so they stay out until then. */ brave?: number; /** Where you sent them. They stay close to it. */ post?: { x: number; z: number }; /** Chose this work without you, and may change to other work. */ free?: boolean; /** Where a fisher stands, and the water next to it. */ bank?: { x: number; z: number; wx: number; wz: number }; /** Waits at the fire, because you called everyone. */ meet?: boolean; /** When it left home to raid you. */ raids?: number; /** Runs away until this time. */ scared?: number; /** A wild animal that does not fight until this time, or until someone hurts it. */ calmed?: number; /** Who a shaman is healing. */ mends?: number; /** What a Parasaurolophus carries for others. */ load?: Cost; /** It is running at a raider, and will hit much harder. */ rush?: boolean; /** When it last did that. */ rushed?: number; /** Lives in a herd without a nest, and is peaceful until one of them is hurt. */ roams?: boolean;
};
export type Event = { t: "hit" | "die" | "hatch" | "tame" | "grow" | "steal" | "save" | "raid" | "built" | "msg" | "throw" | "gain" | "born" | "hold" | "sky" | "seed" | "plant" | "made" | "stuff" | "mount" | "beat"; seed?: Seed; /** How high a spear starts. */ h?: number; x: number; z: number; text?: string; team?: number; x2?: number; z2?: number; kind?: Kind; by?: Kind; res?: "food" | "wood" | "stone"; n?: number; species?: Species; who?: number };
export type Command =
  | { t: "move"; ids: number[]; x: number; z: number }
  | { t: "act"; ids: number[]; target: number }
  | { t: "breed"; ids: number[] }
  | { t: "plant"; seed: Seed; ids: number[]; x: number; z: number }
  /** Calls everyone to the fire, or sends them back to what they were doing. */
  | { t: "meet" }
  | { t: "remove"; ids: number[] }
  | { t: "turn"; ids: number[] }
  /** Puts spikes on these walls and every wall joined to them. */
  | { t: "spikes"; ids: number[] }
  /** Fishers go to the water closest to this place. */
  | { t: "fish"; ids: number[]; x: number; z: number }
  /** Scouts search the dark land on their own, and bring home what they find. */
  | { t: "explore"; ids: number[] }
  /** The shaman dances for rain, or for the sun. */
  | { t: "ritual"; ids: number[] }
  /** The fire flares up and raiders run away for a moment. */
  | { t: "spirit"; ids: number[] }
  /** Wild animals near the shaman stop fighting for a moment. */
  | { t: "calm"; ids: number[] }
  /** Everyone does their own job: gatherers gather what you need most, farmers farm and hunters hunt. */
  | { t: "work"; ids: number[]; job: Job | "beast" }
  | { t: "job"; ids: number[]; job: Job }
  | { t: "make"; item: Item }
  /** Puts the nearest free hunter on a dinosaur or a tower, or brings everyone down. */
  | { t: "mount" | "down"; ids: number[] }
  | { t: "build"; kind: Building; ids: number[]; x: number; z: number; x2?: number; z2?: number; turn?: boolean; face?: number; /** Wall pieces that were planned one by one. */ spots?: [number, number][] };

export const isUnit = (e: Ent) => isPerson(e) || e.kind === "dino" || e.kind === "baby" || e.kind === "child";
/** People who throw spears. */
export const spears = (e: { kind: Kind }) => e.kind === "hunter" || e.kind === "guard";
export const isPerson = (e: Ent): e is Ent & { kind: Job } => JOBS.includes(e.kind as Job);
export const grown = (e: Ent) => isUnit(e) && e.kind !== "baby" && e.kind !== "child";
/** Buildings you can turn. Gates and walls follow the wall. */
export const turns = (e: { kind: Kind | Seed }) => e.kind === "hut" || e.kind === "pen" || e.kind === "farm" || e.kind === "tower";
export const isBuilding = (e: Ent) => e.kind === "fire" || e.kind === "hut" || e.kind === "pen" || e.kind === "farm" || e.kind === "tower" || isWall(e);
export const isWall = (e: { kind: Kind }) => e.kind === "wall" || e.kind === "gate";
/** Still needs a builder. */
export const unfinished = (e: Ent) => e.progress < 1 || (e.spikes !== undefined && e.spikes < 1);
export const flies = (e: Ent) => e.kind === "dino" && !!DINO[e.species].flies;
export const swims = (e: Ent) => (e.kind === "dino" || e.kind === "baby") && !!DINO[e.species].swims;
/** What this one can bring home, if anything. */
export const gives = (e: Ent, k?: Res) => e.kind === "gatherer" || (e.kind === "farmer" && k === "food") || (e.kind === "dino" && !!k && DINO[e.species].gives === k);
export const radius = (e: Ent) => e.kind === "dino" ? DINO[e.species].r * e.genes.size : RADIUS[e.kind];
/** The tiles a wall crosses, from one point to another. */
export function line(x: number, z: number, x2 = x, z2 = z): [number, number][] { const a = Math.floor(x), b = Math.floor(z), n = Math.min(SIZE, Math.max(Math.abs(Math.floor(x2) - a), Math.abs(Math.floor(z2) - b))), o: [number, number][] = []; for (let i = 0; i <= n; i++) o.push([Math.round(a + (Math.floor(x2) - a) * (n ? i / n : 0)) + .5, Math.round(b + (Math.floor(z2) - b) * (n ? i / n : 0)) + .5]); return o; }
export const gateTiles = (x: number, z: number, turn: boolean): [number, number][] => [-1, 0, 1].map(i => turn ? [x, z + i] : [x + i, z]);
const NAMES = [["Brog", "Tarn", "Oruk", "Dak", "Kesh", "Garo", "Ruk", "Toma", "Varg", "Jorr", "Enok", "Grom", "Haku", "Udo", "Bram", "Orso", "Kano", "Miro"], ["Asha", "Ula", "Neka", "Rua", "Oona", "Tala", "Sura", "Yara", "Mika", "Enna", "Kaya", "Lura", "Zina", "Orla", "Wena", "Isha", "Nuri", "Shani"]] as const;
export const RADIUS: Record<Kind, number> = { gatherer: .4, hunter: .4, farmer: .4, scout: .4, fisher: .4, guard: .4, shaman: .4, dino: .7, baby: .3, child: .3, tree: .6, berry: .7, rock: .9, fire: 1.1, hut: 1.9, pen: 2.2, wall: .5, gate: .9, farm: 1.8, tower: 1.2, carcass: .5, nest: .9, egg: .3 };
const GIVES: Partial<Record<Kind, Res>> = { tree: "wood", berry: "food", rock: "stone", farm: "food", carcass: "food" };
/** Meat is for people. The rest depends on who is asked. */
const BRED: Species[] = ["trike", "galli", "para", "anky", "theri", "ptera", "stego", "arthro"];
const can = (e: Ent, o: Ent) => o.kind === "carcass" ? e.kind !== "dino" : gives(e, GIVES[o.kind]);
/** Can this one be gathered from? Saplings must grow first, and a farm feeds only its own tribe. */
const ripe = (e: Ent, team: number) => !!GIVES[e.kind] && e.progress >= 1 && (e.kind !== "farm" || e.team === team);
/** Something new, before anything has happened to it. */
const blank = (kind: Kind, team: number, x: number, z: number): Ent => ({ id: 0, kind, team, x, z, hp: 1, max: 1, dir: 0, order: "idle", target: 0, path: [], repath: 0, goalX: x, goalZ: z, carry: null, amount: 0, hasEgg: false, work: 0, cool: 0, wind: 0, stuck: 0, moving: false, age: 0, species: "raptor", held: null, who: -1, turn: false, eggs: [], mate: 0, back: 0, girl: false, genes: { size: 1, quick: 1, tint: 0 }, progress: 1, left: 0, home: 0, variant: 0, auto: false, on: 0, rider: 0, saddle: false, pack: null, hunts: false });
/** Saves only what is different from something new, so big worlds fit on the device. */
const thin = (l: Iterable<Ent>) => [...l].map(e => { const b = blank(e.kind, e.team, e.x, e.z) as Record<string, unknown>, o: Record<string, unknown> = { kind: e.kind, team: e.team, x: +e.x.toFixed(2), z: +e.z.toFixed(2) }; for (const [k, v] of Object.entries(e)) if (!(k in o) && (typeof v === "object" ? JSON.stringify(v) !== JSON.stringify(b[k]) : v !== b[k])) o[k] = v; return o; });
const full = (l: Partial<Ent>[]) => l.map(o => ({ ...blank(o.kind!, o.team!, o.x!, o.z!), ...o }));
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** Can this one put up buildings of this kind? */
const builds = (e: Ent, k: Kind) => e.kind === "gatherer" || (e.kind === "farmer" && k === "farm");

export class Sim {
  #farmers: Ent[] = []; #diggers: Ent[] = [];
  t = 0; ents = new Map<number, Ent>(); events: Event[] = []; over: "" | "lose" = ""; why: "fire" | "people" = "fire";
  /** The land that has been made so far. */ land: Land = "valley"; private pieces = new Map<number, Piece>(); private quick: (Piece | undefined)[] = []; private earth: Earth; private oldLand?: Land;
  /** Where the player is looking, so that place is awake too. */ eye = { x: HOME, z: HOME, r: 0 }; private look = 0; private hearths: Record<number, number> = {};
  /** The part of the land you know, from corner to corner. */ known = { x0: HOME, z0: HOME, x1: HOME, z1: HOME }; /** Fires and nests: the ground around them is bare. */ bare: { x: number; z: number; fire: boolean; /** When it was left. Grass grows back over it. */ gone?: number }[] = []; tribes: Tribe[] = []; beaten = 0;
  res: Cost[] = [{ food: 120, wood: 90, stone: 0 }];
  seed: number; wave = 0; nextRaid = K.firstRaid; raider = 0; people: Person[] = []; private luck = [0]; private joined = -1; private slept = -1; /** Children who grew up since the tribe last had a shaman. */ private hope = 0; /** When the next ritual is possible. All rituals share this. */ ritualAt = 0; /** The fire flares until this time. */ flare = 0; /** The weather a shaman feels coming. */ private omen: Sky | null = null; /** A raid is going on. Checked a few times a second. */ #alarm = false; private warned = false;
  /** Rain and snow go smoothly from 0 to 1, for both tribes at once. */
  /** Groups the player made, to call them quickly. */ squads: { n: number; ids: number[] }[] = [];
  /** The last night a Smilodon could come. */ prowled = 0; sky: Sky = "sun"; skyLeft = 180; rain = 0; snow = 0;
  stats = { hatched: 0, tamed: 0, stolen: 0, lostEggs: 0 };
  /** Seeds each tribe owns, and the places where they still have to be planted. */
  bag: Record<Seed, number>[] = [{ tree: 2, berry: 0 }]; plots: Plot[] = []; planted = 0; private picked = [0];
  /** Hides and bones, what was made from them, and trophies of beaten giants. */
  stuff = [{ hide: 0, bone: 0 }]; made: Partial<Record<Item, boolean>>[] = [{}]; saddles = [0]; making: { item: Item; left: number } | null = null; trophies: Species[] = []; hunted = 0; nextHerd = 4;
  private next = 1; private rs: number;

  constructor(seed: number, empty = false) {
    this.seed = seed; this.rs = (seed * 48271 + 11) % 2147483647 || 1; for (let i = 0; i < 5; i++) this.rand(); this.earth = new Earth(seed); this.purse(WILD); if (empty) return;
    this.land = this.earth.land(HOME, HOME); this.settle(); this.tend(); this.explore(); this.events = [];
  }
  /** Room for what a tribe owns. */
  private purse(team: number) { this.res[team] = { food: 0, wood: 0, stone: 0 }; this.luck[team] = 0; this.bag[team] = { tree: 0, berry: 0 }; this.picked[team] = 0; this.stuff[team] = { hide: 0, bone: 0 }; this.made[team] = {}; this.saddles[team] = 0; }

  // ---- saving
  save() {
    const { events: _, ents, pieces, quick: _q, earth: _e, eye: _y, tribes, ...rest } = this;
    return JSON.stringify({ v: SAVE, ...rest, ents: thin(ents.values()), tribes: tribes.map(t => ({ ...t, asleep: t.asleep && thin(t.asleep) })), pieces: [...pieces].filter(([, p]) => p.made || p.seen.includes(1)).map(([k, p]) => { let s = ""; for (let i = 0; i < p.grid.length; i += 4) { let b = 0; for (let j = 0; j < 4; j++) b |= (p.wet[i + j]! | p.seen[i + j]! << 1) << j * 2; s += String.fromCharCode(b); } return { k, bits: btoa(s), river: !p.old, made: p.made, t: +p.t.toFixed(1), asleep: p.asleep && thin(p.asleep) }; }) });
  }
  static load(text: string) {
    const { v, ents, pieces, tribes, ...rest } = JSON.parse(text); if (v === 2) return Sim.loadOld(JSON.parse(text)); if (v !== SAVE) throw new Error(`made by another version (${v})`);
    const s = new Sim(rest.seed, true); Object.assign(s, rest); s.earth = new Earth(s.seed, s.oldLand);
    for (const p of pieces as { k: number; river?: boolean; bits: string; made: boolean; t: number; asleep?: Partial<Ent>[] }[]) { const q = s.piece(p.k, !!p.river), b = atob(p.bits); q.old = !p.river; for (let i = 0; i < q.grid.length; i++) { const n = b.charCodeAt(i >> 2) >> i % 4 * 2; q.wet[i] = q.grid[i] = n & 1; q.seen[i] = n >> 1 & 1; } q.made = p.made; q.t = p.t; q.asleep = p.asleep && full(p.asleep); }
    s.tribes = (tribes as (Tribe & { asleep?: Partial<Ent>[] })[]).map(t => ({ ...t, asleep: t.asleep && full(t.asleep) })); s.ents = new Map(full(ents).map(e => [e.id, e]));
    for (const l of [s.ents.values(), ...[...s.pieces.values()].map(p => p.asleep ?? []), ...s.tribes.map(t => t.asleep ?? [])]) for (const e of l) s.block(e, true); return s;
  }
  /** Worlds from before the land was endless become the middle of it. The new land starts at their edge. */
  private static loadOld({ v: _, ents, grid, seen, land, water: _w, gone, enemyTrain, freeJobs, stumps: _s, ...rest }: { v: number; ents: Ent[]; grid: string; seen?: string; land: Land; water: string; gone: boolean; enemyTrain: number; freeJobs?: boolean; seed: number; people: Person[]; plots: Plot[]; stumps?: unknown; next: number }) {
    const s = new Sim(rest.seed, true); Object.assign(s, rest); s.purse(WILD); s.land = s.oldLand = land; s.earth = new Earth(s.seed, land);
    for (let j = 0; j < OLD; j++) for (let i = 0; i < OLD; i++) { const X = i + OLD_AT, Z = j + OLD_AT, p = s.piece(s.key(X, Z), false), n = Z % CH * CH + X % CH; p.made = p.old = true; p.wet[n] = p.grid[n] = +(grid[j * OLD + i] === "1"); if (seen?.[j * OLD + i] === "1") s.show(X, Z); }
    for (const e of ents) { for (const k of ["x", "goalX"] as const) e[k] += OLD_AT; for (const k of ["z", "goalZ"] as const) e[k] += OLD_AT; e.path = []; e.repath = 0; if (e.den) e.den = { x: e.den.x + OLD_AT, z: e.den.z + OLD_AT }; if (!freeJobs && isPerson(e)) (e as Ent).girl = e.kind === "gatherer"; if (e.order === "move") e.order = "idle"; if (e.kind === "berry" && e.left < 1) Object.assign(e, { left: 120, progress: .02 }); if (e.kind === "fire") s.hearths[e.team] = e.id; if (e.kind === "fire" || e.kind === "nest") s.bare.push({ x: e.x, z: e.z, fire: e.kind === "fire" }); }
    s.ents = new Map(full(ents).map(e => [e.id, e])); for (const e of s.ents.values()) s.block(e, true); for (const q of s.plots) { q.x += OLD_AT; q.z += OLD_AT; }
    const f = s.fire(1); s.tribes = [{ team: 1, name: TRIBES[s.seed % TRIBES.length]!, x: f?.x ?? HOME, z: f?.z ?? HOME, train: enemyTrain, gone: gone || !f }];
    for (const p of s.people) { if (p.grown) p.job ??= p.girl ? "gatherer" : "hunter"; p.gen ??= p.mum >= 0 ? 1 + Math.max(s.people[p.mum]!.gen, s.people[p.dad]!.gen) : p.born > 0 ? 1 : 0; } if (!seen) s.explore(); s.tend(); s.events = []; return s;
  }

  // ---- the land, piece by piece
  private key(x: number, z: number) { return Math.floor(z / CH) * WIDE + Math.floor(x / CH); }
  private piece(k: number, water = true) {
    let p = this.quick[k]; if (p) return p; p = { grid: new Uint8Array(CH * CH), wet: new Uint8Array(CH * CH), seen: new Uint8Array(CH * CH), made: false, t: this.t }; this.quick[k] = p; this.pieces.set(k, p); if (!water) return p;
    const X = k % WIDE * CH, Z = Math.floor(k / WIDE) * CH, near = this.earth.sites(X + CH / 2, Z + CH / 2, CH / 2 + 28); for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) { const w = this.earth.wet(X + i + .5, Z + j + .5, near); if (w === 1) p.wet[j * CH + i] = p.grid[j * CH + i] = 1; else if (w) (p.ford ??= new Uint8Array(CH * CH))[j * CH + i] = 1; } return p;
  }
  /** What is on this tile: 0 free, 1 water, 2 blocked, 3 and up a gate. */
  tile(i: number, j: number) { return i < 0 || j < 0 || i >= SIZE || j >= SIZE ? 2 : this.piece((j / CH | 0) * WIDE + (i / CH | 0)).grid[j % CH * CH + i % CH]!; }
  /** Is this shallow water that you can walk through? */
  ford(i: number, j: number) { return i >= 0 && j >= 0 && i < SIZE && j < SIZE && !!this.piece((j / CH | 0) * WIDE + (i / CH | 0)).ford?.[j % CH * CH + i % CH]; }
  /** Which way the water runs here. */
  flow(x: number, z: number) { return this.earth.flow(x, z); }
  private put(i: number, j: number, v: number) { if (i >= 0 && j >= 0 && i < SIZE && j < SIZE) this.piece((j / CH | 0) * WIDE + (i / CH | 0)).grid[j % CH * CH + i % CH] = v; }
  /** Was this tile ever seen? */
  saw(i: number, j: number) { return !!this.quick[(j / CH | 0) * WIDE + (i / CH | 0)]?.seen[j % CH * CH + i % CH]; }
  /** Everything you have seen of one piece, or nothing if you never saw it. */
  sawPiece(ci: number, cj: number) { return this.quick[cj * WIDE + ci]?.seen; }
  private show(i: number, j: number) { if (i < 0 || j < 0 || i >= SIZE || j >= SIZE) return; const s = this.piece((j / CH | 0) * WIDE + (i / CH | 0)).seen, n = j % CH * CH + i % CH, k = this.known; if (s[n]) return; s[n] = 1; k.x0 = Math.min(k.x0, i); k.z0 = Math.min(k.z0, j); k.x1 = Math.max(k.x1, i + 1); k.z1 = Math.max(k.z1, j + 1); }
  /** Shows all land around a place. Only for trying things out. */
  reveal(x: number, z: number, r: number) { for (let j = Math.floor((z - r) / CH) - 1; j <= Math.floor((z + r) / CH) + 1; j++) for (let i = Math.floor((x - r) / CH) - 1; i <= Math.floor((x + r) / CH) + 1; i++) { const k = j * WIDE + i, p = this.piece(k); if (!p.made) this.fill(k, p); } for (let j = Math.floor(z - r); j < z + r; j++) for (let i = Math.floor(x - r); i < x + r; i++) this.show(i, j); }
  /** The closest camp of another tribe, found or not. */
  closest(x: number, z: number) { return this.earth.tribes(x, z, 300).filter(s => !this.tribes.some(t => t.gone && t.x === s.x && t.z === s.z)).sort((a, b) => dist(a, { x, z }) - dist(b, { x, z }))[0]; }
  /** Is this piece finished, and everything around it too? Then it can be drawn. */
  ready(ci: number, cj: number) { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (!this.quick[(cj + b) * WIDE + ci + a]?.made) return false; return true; }
  landAt(x: number, z: number) { return this.earth.land(x, z); }
  /** Wakes the land near your people, near other tribes and where you look. Makes it first if it is new. The rest sleeps. */
  private tend() {
    const want = new Set<number>(), box = (x: number, z: number, r: number, make: boolean) => { for (let j = Math.floor((z - r) / CH); j <= Math.floor((z + r) / CH); j++) for (let i = Math.floor((x - r) / CH); i <= Math.floor((x + r) / CH); i++) { const k = j * WIDE + i; if (i >= 0 && j >= 0 && i < WIDE && j < WIDE && (make || this.quick[k]?.made)) want.add(k); } };
    const own = this.list(e => e.team === PLAYER && !isWall(e)), done = new Set<number>(), home = this.fire(PLAYER), eye = this.eye; for (const e of own) { const k = Math.floor(e.z / 8) * SIZE + Math.floor(e.x / 8); if (!done.has(k)) { done.add(k); box(e.x, e.z, 42, true); } } box(eye.x, eye.z, eye.r + 8, false);
    const near = (t: { x: number; z: number }) => (!!home && dist(t, home) < K.tribeNear) || own.some(e => dist(e, t) < 50) || (Math.abs(t.x - eye.x) < eye.r + 24 && Math.abs(t.z - eye.z) < eye.r + 24);
    if (home) for (const s of this.earth.tribes(home.x, home.z, K.tribeNear)) if (dist(s, home) < K.tribeNear) box(s.x, s.z, 26, true);
    for (const t of this.tribes) if (!t.gone && near(t)) { box(t.x, t.z, 26, true); if (t.asleep) { const l = t.asleep; t.asleep = undefined; for (const e of l) this.ents.set(e.id, e); } }
    for (const k of want) { const p = this.piece(k); if (!p.made) this.fill(k, p); if (p.asleep) { const gap = this.t - p.t; for (const e of p.asleep) { e.age += gap; if ((e.kind === "tree" || e.kind === "berry") && e.progress < 1) e.progress = Math.min(1, e.progress + gap / (e.kind === "tree" ? K.treeGrow : K.berryGrow)); this.ents.set(e.id, e); } p.asleep = undefined; } p.t = this.t; }
    for (const e of [...this.ents.values()]) {
      if (e.team === PLAYER) continue; if (rival(e)) { const t = this.tribes.find(t => t.team === e.team); if (t && !t.gone && !near(t)) { (t.asleep ??= []).push(e); this.ents.delete(e.id); } continue; }
      const p = this.piece(this.key(e.x, e.z)); if (p.asleep || this.t - p.t > 4) { (p.asleep ??= []).push(e); this.ents.delete(e.id); }
    }
  }
  /** Has your tribe been close enough to see this place? */
  knows(e: { x: number; z: number }) { return this.saw(Math.max(0, e.x | 0), Math.max(0, e.z | 0)); }
  /** Everyone in your tribe lights up the land around them. */
  private explore() {
    const dark = this.list(e => (e.kind === "nest" || (e.kind === "fire" && rival(e))) && !this.knows(e));
    for (const e of this.ents.values()) {
      if (e.team !== PLAYER || (isBuilding(e) && e.progress < 1) || isWall(e)) continue; const r = e.kind === "fire" ? K.seeFire : e.kind === "tower" ? K.seeTower : isBuilding(e) ? K.seeBuilding : flies(e) ? K.seeFlying : e.kind === "scout" ? K.seeScout : e.kind === "guard" ? K.seeGuard : K.seeUnit;
      for (let j = Math.floor(e.z - r); j <= e.z + r; j++) for (let i = Math.floor(e.x - r); i <= e.x + r; i++) if (Math.hypot(i + .5 - e.x, j + .5 - e.z) <= r) this.show(i, j);
    }
    for (const e of dark) if (this.knows(e)) this.events.push({ t: "msg", x: e.x, z: e.z, text: e.kind === "fire" ? `You found the camp of the ${this.tribeOf(e)?.name} tribe` : `You found a ${DINO[e.species].name} nest` });
  }
  tribeOf(e: { team: number }) { return this.tribes.find(t => t.team === e.team); }
  /** Other tribes that are awake and still have a fire. */
  rivals() { return this.tribes.filter(t => !t.gone && this.fire(t.team)); }
  rand() { this.rs = (this.rs * 16807) % 2147483647; return this.rs / 2147483647; }
  private rr(a: number, b: number) { return a + this.rand() * (b - a); }
  get(id: number) { return this.ents.get(id); }
  list(f: (e: Ent) => boolean) { const o: Ent[] = []; for (const e of this.ents.values()) if (f(e)) o.push(e); return o; }
  fire(team: number) { return this.ents.get(this.hearths[team] ?? 0); }
  /** People and children, with a child on the way. Tents hold them. */
  pop(team: number) { return this.folk(team) + this.list(e => e.team === team && e.order === "family" && e.id < e.mate).length; }
  /** Dinosaurs, their young and the eggs in the pens. Pens hold them. */
  herdOf(team: number) { return this.list(e => e.team === team && (e.kind === "dino" || e.kind === "baby" || e.kind === "pen")).reduce((n, e) => n + (e.kind === "pen" ? e.eggs.length : e.order === "breed" && e.id < e.mate ? 2 : 1), 0); }
  stalls(team: number) { return K.perPen * this.list(e => e.team === team && e.kind === "pen" && e.progress >= 1).length; }
  /** Everyone alive in a tribe, children too. */ folk(team: number) { return this.list(e => e.team === team && (isPerson(e) || e.kind === "child") && e.hp > 0).length; }
  cap(team: number) { return K.perTent * this.list(e => e.team === team && e.kind === "hut" && e.progress >= 1).length; }
  free(x: number, z: number, team = -9, swim = false) { if (!(x >= 1 && z >= 1 && x < SIZE - 1 && z < SIZE - 1)) return false; const g = this.tile(x | 0, z | 0); return (g === 0 || g === 3 + team || (swim && g === 1)); }
  private rename(girl: boolean) { const all = NAMES[girl ? 1 : 0]!, used = this.people.map(p => p.name), left = all.filter(n => !used.includes(n)); if (left.length) return left[this.rand() * left.length | 0]!; const n = all[this.rand() * all.length | 0]!; return `${n} ${["II", "III", "IV", "V", "VI", "VII", "VIII"][used.filter(u => u.startsWith(n)).length - 1] ?? used.length}`; }
  private join(girl: boolean, mum = -1, dad = -1, job?: Job, gen = 0) { return this.people.push({ name: this.rename(girl), girl, mum, dad, born: this.t, died: 0, grown: !!job, job, gen }) - 1; }
  /** Relatives share a parent or a grandparent. They never have children together. */
  related(a: number, b: number) { const up = (i: number, d: number): number[] => { const p = this.people[i]; return p ? [i, ...(d ? [...up(p.mum, d - 1), ...up(p.dad, d - 1)] : [])] : []; }, x = up(a, 2); return up(b, 2).some(i => x.includes(i)); }

  /** Only two people of the same age group, who are not family, have children together. */
  private match(a: Ent, b: Ent) { return this.people[a.who]?.gen === this.people[b.who]?.gen && !this.related(a.who, b.who); }

  add(kind: Kind, team: number, x: number, z: number, more: Partial<Ent> = {}): Ent {
    const hp = ({ gatherer: K.gathererHp, hunter: K.hunterHp, farmer: K.gathererHp, scout: K.scoutHp, fisher: K.gathererHp, guard: K.guardHp, shaman: K.gathererHp, dino: DINO[more.species ?? "raptor"].hp, baby: 30, child: 30, fire: 420, hut: 200, pen: 160, wall: 150, gate: 240, farm: 90, tower: 220 } as Record<string, number>)[kind] ?? 1;
    const e: Ent = { ...blank(kind, team, x, z), id: this.next++, hp, max: hp, dir: this.rand() * 6.28, left: kind === "tree" ? 60 : kind === "berry" ? 120 : kind === "rock" ? 160 : 0, variant: this.rand() * 1000 | 0, ...more };
    if (kind === "fire") this.hearths[team] = e.id; if (kind === "fire" || kind === "nest") this.bare.push({ x, z, fire: kind === "fire" }); this.ents.set(e.id, e); this.block(e, true); return e;
  }
  private block(e: Ent, on: boolean) {
    if (isWall(e)) { for (const [x, z] of e.kind === "gate" ? gateTiles(e.x, e.z, e.turn) : [[e.x, e.z]] as const) this.put(x! | 0, z! | 0, on ? e.kind === "gate" ? 3 + e.team : 2 : 0); return; }
    const r = ({ tree: 0, berry: 0, rock: 1, fire: 1, hut: 1.6, pen: 1.9, tower: .7 } as Record<string, number>)[e.kind]; if (r === undefined) return;
    for (let j = Math.floor(e.z - r); j <= Math.floor(e.z + r); j++) for (let i = Math.floor(e.x - r); i <= Math.floor(e.x + r); i++)
      if (Math.hypot(i + .5 - e.x, j + .5 - e.z) <= r + .45 && this.tile(i, j) !== 1) this.put(i, j, on ? 2 : 0);
  }
  private remove(e: Ent) { this.block(e, false); this.ents.delete(e.id); if (e.kind === "nest" || e.kind === "fire") for (const b of this.bare) if (b.x === e.x && b.z === e.z) b.gone ??= this.t; }
  /** How bare the ground still is around an old nest or fire: 1 is bare, 0 is all grass again. */
  worn(b: { gone?: number }) { return b.gone === undefined ? 1 : Math.max(0, 1 - (this.t - b.gone) / K.grassBack); }
  /** A nest without eggs or parents falls apart. */
  private decay() { for (const n of this.list(e => e.kind === "nest" && !e.eggs.length)) { if (this.list(e => e.team === WILD && isUnit(e) && e.home === n.id).length) { n.work = 0; continue; } n.work += .4; if (n.work > K.nestFades) this.remove(n); } }

  // ---- what lives where
  private found(kind: Kind, x: number, z: number, more: Partial<Ent> = {}) { if (this.free(x, z) && !this.ford(x | 0, z | 0)) this.add(kind, WILD, x, z, more); }
  /** A fire with tents, berries, rocks and a few trees around it. */
  private camp(team: number, x: number, z: number, tents: number, r: () => number) {
    this.add("fire", team, x, z); const a0 = r() * 6.28, huts = [4.95, 3.75, 5.95].slice(0, tents).map((a, i) => [Math.cos(a0 + a) * (i ? 6.4 : 5.6), Math.sin(a0 + a) * (i ? 6.4 : 5.6)] as const); for (const [a, b] of huts) this.add("hut", team, x + a, z + b);
    for (let i = 0; i < 4; i++) this.found("berry", x + Math.cos(a0 + i * .28) * 6.5, z + Math.sin(a0 + i * .28) * 6.5); for (let i = 0; i < 3; i++) this.found("rock", x + Math.cos(a0 + 2.1 + i * .32) * 8.4, z + Math.sin(a0 + 2.1 + i * .32) * 8.4);
    for (let i = 0; i < 18; i++) { const a = Math.floor(Math.cos(a0 + 4) * 12 + r() * 7 - 3.5), b = Math.floor(Math.sin(a0 + 4) * 12 + r() * 7 - 3.5); if (Math.hypot(a, b) > 8 && huts.every(h => Math.hypot(a - h[0], b - h[1]) > 4.6)) this.found("tree", x + a, z + b); }
  }
  /** Your tribe starts with six people, so there are three pairs who are not family. */
  private settle() { this.camp(PLAYER, HOME, HOME, 2, dice(this.seed, 3, 3)); for (let i = 0; i < 6; i++) { const girl = i % 2 === 0, job: Job = i < 3 ? "gatherer" : "hunter"; this.add(job, PLAYER, HOME + (i - 2.5) * .95, HOME + 2.7 + i % 2 * .8, { dir: 1.2 + i * .15, girl, who: this.join(girl, -1, -1, job) }); } }
  private settler(s: Site, r: () => number) {
    if (s.kind === "nest") { this.nest(s.species!, s.x, s.z, s.guards ?? DINO[s.species!].guards, s.eggs ?? DINO[s.species!].eggs); return; }
    if (s.kind !== "tribe") return; const team = this.tribes.reduce((n, t) => Math.max(n, t.team), WILD) + 1, used = this.tribes.map(t => t.name), left = TRIBES.filter(n => !used.includes(n)), names = left.length ? left : TRIBES, name = names[r() * names.length | 0]!, n = Math.min(10, 4 + Math.floor(dist(s, { x: HOME, z: HOME }) / 130) + Math.floor(this.t / 500)); // tribes far away, or found late, have grown
    this.tribes.push({ team, name, x: s.x, z: s.z, train: 10 + r() * 25, gone: false }); this.purse(team); this.res[team] = { food: 200, wood: 150, stone: 60 }; this.camp(team, s.x, s.z, n > 5 ? 2 : 1, r);
    for (let i = 0; i < n; i++) this.add(i % 2 ? "hunter" : "gatherer", team, s.x + (i % 5 - 2) * .95, s.z + 2.7 + (i / 5 | 0) * .9, { girl: r() < .5 }); this.fire(team)!.eggs = [{ left: K.tribeEgg, species: "raptor" }, { left: K.tribeEgg * 3, species: BRED[r() * BRED.length | 0]! }, { left: 1e6, species: BRED[r() * BRED.length | 0]! }]; // the tribe hatches the first two in time, and you can take any of them
  }
  /** Puts everything on a new piece of land. */
  private fill(k: number, p: Piece) {
    p.made = true; p.t = this.t; const X = k % WIDE * CH, Z = Math.floor(k / WIDE) * CH, r = dice(this.seed + 61, X, Z), sites = this.earth.sites(X + CH / 2, Z + CH / 2, CH / 2 + 18), mine = (s: { x: number; z: number }) => s.x >= X && s.z >= Z && s.x < X + CH && s.z < Z + CH; for (const s of sites) if (mine(s)) this.settler(s, r);
    const clear = (x: number, z: number, q = 1) => !this.earth.inOld(x, z, 1) && sites.every(s => dist(s, { x, z }) > (s.kind === "nest" ? 4 : 10.5 * q)), land = this.earth.land(X + CH / 2, Z + CH / 2), [groves, lo, hi, wide] = { valley: [2.8, 6, 15, 3.2], plains: [1.8, 3, 9, 3.8], jungle: [4.2, 8, 17, 3.4] }[land] as [number, number, number, number], spot = () => [X + r() * CH, Z + r() * CH] as const;
    for (let i = 0; i < Math.round(groves * 1.6); i++) { const [x, z] = spot(); if (r() * 1.6 > this.earth.woods(x, z) || !clear(x, z)) continue; for (let n = lo + r() * (hi - lo) | 0; n > 0; n--) { const a = Math.floor(x + (r() * 2 - 1) * wide) + .5, b = Math.floor(z + (r() * 2 - 1) * wide) + .5; if (clear(a, b, .9) && this.earth.trail(a, b) > 1.2) this.found("tree", a, b); } }
    if (r() < .85) { const [x, z] = spot(); if (clear(x, z)) { this.found("berry", x, z); this.found("berry", x + 1.6, z + .5); } } if (r() < .8) { const [x, z] = spot(); if (clear(x, z) && this.earth.trail(x, z) > 2.5) this.found("rock", x, z); }
    if (r() < .1) { const [x, z] = spot(); if (clear(x, z) && !sites.some(s => dist(s, { x, z }) < 14) && this.free(x, z) && dist({ x, z }, { x: HOME, z: HOME }) > 30) this.herd(x, z); }
  }
  private nest(species: Species, x: number, z: number, guards: number, eggs: number) { const n = this.add("nest", WILD, x, z, { species, eggs: Array.from({ length: eggs }, () => ({ left: 0, species })) }), w = DINO[species].r + .9; for (let g = 0; g < guards; g++) this.add("dino", WILD, x + (g ? w : -w), z + .8, { species, home: n.id }); }

  // ---- finding a way (A*)
  findPath(sx: number, sz: number, gx: number, gz: number, reach: number, team = -9, swim = false): [number, number][] {
    const D = Math.hypot(gx - sx, gz - sz); if (D > 130) { gx = sx + (gx - sx) / D * 110; gz = sz + (gz - sz) / D * 110; reach = 9; } // far away: first most of the way, then look again
    // only the land around the two ends is searched. x0 and z0 are its corner, S and T its size
    const M = 34, x0 = Math.max(0, Math.floor(Math.min(sx, gx)) - M), z0 = Math.max(0, Math.floor(Math.min(sz, gz)) - M), S = Math.min(SIZE, Math.floor(Math.max(sx, gx)) + M) - x0, T = Math.min(SIZE, Math.floor(Math.max(sz, gz)) + M) - z0, tile = (n: number) => this.tile(x0 + n % S, z0 + (n / S | 0)), shut = (n: number) => { const g = tile(n); return !!g && !(swim && g === 1); };
    const g = new Float32Array(S * T).fill(1e9), from = new Int32Array(S * T).fill(-1), s = ((sz | 0) - z0) * S + (sx | 0) - x0, heap: [number, number][] = [];
    const h = (n: number) => Math.max(0, Math.hypot(x0 + n % S + .5 - gx, z0 + ((n / S) | 0) + .5 - gz) - reach);
    const push = (f: number, n: number) => { let i = heap.push([f, n]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p]![0] <= heap[i]![0]) break; [heap[p], heap[i]] = [heap[i]!, heap[p]!]; i = p; } };
    const pop = () => { const top = heap[0]!, l = heap.pop()!; if (heap.length) { heap[0] = l; for (let i = 0; ;) { let m = i; for (const c of [i * 2 + 1, i * 2 + 2]) if (c < heap.length && heap[c]![0] < heap[m]![0]) m = c; if (m === i) break;[heap[m], heap[i]] = [heap[i]!, heap[m]!]; i = m; } } return top[1]; };
    g[s] = 0; push(h(s), s); let best = s, bh = h(s); const done = new Uint8Array(S * T);
    while (heap.length) {
      const n = pop(); if (done[n]) continue; done[n] = 1; const hn = h(n); if (hn < bh) { bh = hn; best = n; } if (hn <= .001) break;
      const i = n % S, j = (n / S) | 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        if (!a && !b) continue; const x = i + a, z = j + b; if (x < 1 || z < 1 || x >= S - 1 || z >= T - 1) continue; const m = z * S + x;
        if ((shut(m) && tile(m) !== 3 + team) || (a && b && (shut(j * S + x) || shut(z * S + i)))) continue;
        const c = g[n]! + (a && b ? 1.414 : 1); if (c < g[m]!) { g[m] = c; from[m] = n; push(c + h(m), m); }
      }
    }
    const p: [number, number][] = []; for (let n = best; n !== s && n >= 0; n = from[n]!) p.push([x0 + n % S + .5, z0 + ((n / S) | 0) + .5]);
    p.reverse(); if (reach < .6 && bh < .6 && this.free(gx, gz, team, swim)) p.push([gx, gz]); return this.smooth(sx, sz, p, team, swim);
  }
  private clearLine(x: number, z: number, X: number, Z: number, team: number, swim: boolean) { const d = Math.hypot(X - x, Z - z), n = Math.ceil(d * 4), px = -(Z - z) / (d || 1) * .3, pz = (X - x) / (d || 1) * .3; for (let i = 0; i <= n; i++) { const a = x + (X - x) * i / n, b = z + (Z - z) * i / n; if (!this.free(a + px, b + pz, team, swim) || !this.free(a - px, b - pz, team, swim)) return false; } return true; }
  private smooth(x: number, z: number, p: [number, number][], team: number, swim: boolean) { const o: [number, number][] = []; let i = 0; while (i < p.length) { let j = Math.min(p.length - 1, i + 12); while (j > i && !this.clearLine(x, z, p[j]![0], p[j]![1], team, swim)) j--; o.push(p[j]!);[x, z] = p[j]!; i = j + 1; } return o; }

  private route(e: Ent, x: number, z: number, reach: number) { if (!flies(e)) return this.findPath(e.x, e.z, x, z, reach, e.team, swims(e)); const d = Math.hypot(x - e.x, z - e.z), f = Math.max(0, d - reach) / (d || 1); return d > reach ? [[e.x + (x - e.x) * f, e.z + (z - e.z) * f]] as [number, number][] : []; }

  // ---- commands: the only way a player can change the world
  cmd(team: number, c: Command): string {
    if (this.over) return ""; const mine = (ids: number[]) => ids.map(i => this.get(i)).filter((e): e is Ent => !!e && e.team === team && grown(e) && e.order !== "ride" || !!e && e.team === team && e.order === "ride" && !e.on); // whoever sits on a dinosaur goes where it goes
    if ("ids" in c && c.t !== "plant") for (const i of c.ids) { const e = this.get(i); if (e?.free) e.free = undefined; if (e?.meet) e.meet = undefined; }
    const until = Math.max(team === PLAYER && this.raided ? this.t + 60 : 0, this.sky !== "sun" ? this.t + this.skyLeft + 30 : 0, this.night > .2 ? this.t + (1 - (this.t / K.dayLength + .12) % 1) * K.dayLength : 0); // until the weather clears, the morning comes or the raid is over
    if (team === PLAYER && until && "ids" in c && c.t !== "job") for (const e of this.list(e => c.ids.includes(e.id) || (!!e.on && c.ids.includes(e.on)))) e.brave = until;
    if (c.t === "meet") {
      const own = this.fire(team); if (!own) return ""; const here = this.list(e => e.team === team && !!e.meet); if (here.length) { for (const e of here) { e.meet = e.post = undefined; this.resume(e); } return ""; }
      const u = this.list(e => e.team === team && isPerson(e) && !e.hasEgg).sort((a, b) => a.id - b.id), spots: [number, number][] = []; for (let r = 3; spots.length < u.length && r < 14; r += 1.2) for (let i = 0, n = Math.floor(r * 5); i < n; i++) { const x = own.x + Math.cos(i / n * 6.283) * r, z = own.z + Math.sin(i / n * 6.283) * r; if (this.free(x, z, team)) spots.push([x, z]); }
      if (team === PLAYER && this.raided) for (const e of u) e.brave = this.t + 60; for (const e of u) { const spot = spots.sort((a, b) => Math.hypot(a[0] - own.x, a[1] - own.z) - Math.hypot(b[0] - own.x, b[1] - own.z) || Math.hypot(a[0] - e.x, a[1] - e.z) - Math.hypot(b[0] - e.x, b[1] - e.z)).shift(); if (!spot) break; const back = this.job(e); this.order(e, "move", 0, ...spot); e.back = back; e.meet = true; e.post = { x: spot[0], z: spot[1] }; } return "";
    }
    if (c.t === "make") {
      const m = MAKE[c.item], q = this.stuff[team]!, r = this.res[team]!; if (this.made[team]![c.item] && c.item !== "saddle") return "You already have this"; if (this.making) return "Something else is being made";
      for (const [have, need, name] of [[q.hide, m.hide, "hides"], [q.bone, m.bone, "bones"], [r.wood, m.wood, "wood"], [r.stone, m.stone, "stone"]] as const) if (have < need) return `Not enough ${name}`;
      q.hide -= m.hide; q.bone -= m.bone; r.wood -= m.wood; r.stone -= m.stone; this.making = { item: c.item, left: K.makeTime }; return "";
    }
    if (c.t === "down") { for (const e of this.list(e => e.team === team && !!e.on && c.ids.includes(e.on))) this.idle(e); return ""; }
    if (c.t === "job") {
      if (team === PLAYER && this.raided) return "Nobody can change jobs during a raid";
      if (c.job === "shaman") return "Nobody can choose to be a shaman"; if (c.ids.length && c.ids.every(i => this.get(i)?.kind === "shaman")) return "A shaman stays a shaman";
      for (const e of c.ids.map(i => this.get(i))) {
        if (!e || e.team !== team || !isPerson(e) || e.kind === c.job || (e.kind as Job) === "shaman") continue; this.idle(e); e.hunts = false; const part = e.hp / e.max; e.kind = c.job; e.max = c.job === "hunter" ? K.hunterHp : c.job === "guard" ? K.guardHp : c.job === "scout" ? K.scoutHp : K.gathererHp; e.hp = e.max * part; // just as hurt as before
        const p = this.people[e.who], own = this.fire(team); if (p) p.job = c.job; if (own && (e.amount || e.pack || e.hasEgg)) this.order(e, "return", own.id); // whatever they carry still comes home
      } return "";
    }
    if (c.t === "work") {
      const own = this.fire(team); let why = "", some = false; if (!own) return "";
      for (const e of mine(c.ids)) { if (c.job === "beast") { if (e.kind === "dino" && DINO[e.species].work && !e.hasEgg) { some = true; if (e.amount) this.order(e, "return", own.id); else this.idle(e); e.post = undefined; e.work = K.idleWork + 1; } continue; } if (e.kind !== c.job) continue; let o: Ent | undefined;
        if (c.job === "hunter") { o = this.nearest(e, 60, o => o.kind === "dino" && o.team === WILD && !!DINO[o.species].prey && this.knows(o)); if (!o) why = "No prey in sight. Send a scout to find some"; }
        else if (c.job === "farmer") { const farms = this.list(o => o.kind === "farm" && o.team === team).sort((a, b) => dist(a, e) - dist(b, e)), busy = (f: Ent) => this.list(q => q !== e && q.team === team && (q.order === "gather" || q.order === "return") && (q.target === f.id || q.home === f.id)).length; o = farms.filter(f => f.progress >= 1).sort((a, b) => busy(a) - busy(b))[0]; const site = farms.find(f => f.progress < 1); if (!o && site) { this.order(e, "build", site.id); some = true; continue; } if (!o) why = "Build a farm first"; }
        else if (c.job === "guard") { some = true; if (e.hasEgg || e.amount || e.pack) this.order(e, "return", own.id); else this.idle(e); e.post = undefined; if (dist(e, own) > 9) { const a = this.rr(0, 6.28); e.path = this.route(e, own.x + Math.cos(a) * 5, own.z + Math.sin(a) * 5, 1); } continue; }
        else if (c.job === "fisher") { e.bank = undefined; if (this.toWater(e, own)) some = true; else why = "No safe water in sight. Send a scout to find a river"; continue; }
        else { o = this.chore(e, own); if (!o) why = "Nothing safe to gather near your fire"; }
        if (!o) continue; some = true; this.order(e, c.job === "hunter" ? "attack" : "gather", o.id); if (c.job === "hunter") e.hunts = true; if (c.job === "gatherer") e.free = true;
      } return some ? "" : why;
    }
    if (c.t === "calm") {
      const e = mine(c.ids).find(e => e.kind === "shaman"); if (!e) return ""; if (this.t < this.ritualAt) return "The spirits need rest first"; const all = this.list(o => o.team === WILD && o.kind === "dino" && !DINO[o.species].prey && dist(o, e) < K.calmReach); if (!all.length) return "No wild animals are close to your shaman"; if (this.res[team]!.food < K.ritualFood) return "Not enough food";
      this.res[team]!.food -= K.ritualFood; this.ritualAt = this.t + K.calmRest; for (const o of all) { o.calmed = this.t + K.calmTime * (DINO[o.species].boss ? .5 : 1); o.scared = undefined; this.idle(o); } this.events.push({ t: "msg", x: e.x, z: e.z, text: "The animals are calm. Be quick, and do not hurt them" }); return "";
    }
    if (c.t === "spirit") {
      const own = this.fire(team), e = mine(c.ids).find(e => e.kind === "shaman"); if (!e || !own) return ""; if (this.t < this.ritualAt) return "The spirits need rest first"; const foes = this.list(o => rival(o) && isUnit(o) && !o.on && dist(o, own) < K.spiritReach); if (!foes.length) return "Wait until raiders are at your fire"; if (dist(e, own) > K.spiritReach) return "The shaman is too far from the fire"; if (this.res[team]!.food < K.ritualFood) return "Not enough food";
      this.res[team]!.food -= K.ritualFood; this.ritualAt = this.t + K.spiritRest; this.flare = this.t + 1.5; for (const o of foes) { o.scared = this.t + K.spiritTime; o.wind = 0; o.path = []; } this.events.push({ t: "msg", x: own.x, z: own.z, text: "The spirits rise from the fire. The raiders run!" }); return "";
    }
    if (c.t === "ritual") {
      const e = mine(c.ids).find(e => e.kind === "shaman"); if (!e) return ""; if (this.t < this.ritualAt) return "The spirits need rest first"; if (this.res[team]!.food < K.ritualFood) return "Not enough food"; if (e.order !== "ritual") this.order(e, "ritual"); return "";
    }
    if (c.t === "explore") { for (const e of mine(c.ids)) if (e.kind === "scout") { e.hunts = true; e.back = 0; const own = this.fire(team); if (own && (e.amount || e.pack || e.hasEgg)) this.order(e, "return", own.id); else this.order(e, "explore"); } return ""; }
    if (c.t === "mount") {
      let why = ""; for (const t of c.ids.map(i => this.get(i))) {
        if (!t || t.team !== team || (t.kind === "tower" ? t.progress < 1 : t.kind !== "dino" || !DINO[t.species].rides || t.rider)) continue; const beast = t.kind === "dino"; if (beast && !this.seat(t)) { why = "Make a saddle in your bag first"; continue; }
        const h = this.list(e => e.team === team && spears(e) && (!e.on || e.order === "hide") && !e.hasEgg && !["family", "ride", "guard"].includes(e.order)).sort((a, b) => (+(a.kind === "guard") - +(b.kind === "guard")) * (beast ? 1 : -1) || dist(a, t) - dist(b, t))[0]; if (!h) { why = "You need a free hunter or guard"; continue; } this.order(h, beast ? "ride" : "guard", t.id);
      } return why;
    }
    if (c.t === "fish") { let why = "", some = false; for (const e of mine(c.ids)) if (e.kind === "fisher") { e.bank = undefined; if (this.toWater(e, c, 10)) some = true; else why = "Nobody can fish there"; } return some ? "" : why; }
    if (c.t === "move" || c.t === "act") for (const e of mine(c.ids)) e.hunts = false;
    if (c.t === "move") { const u = mine(c.ids), n = Math.ceil(Math.sqrt(u.length)); u.forEach((e, i) => { let x = c.x + (i % n - (n - 1) / 2) * 1.2, z = c.z + (((i / n) | 0) - (n - 1) / 2) * 1.2; if (!this.free(x, z, -9, swims(e))) { x = c.x; z = c.z; } this.order(e, "move", 0, x, z); if (team === PLAYER) e.post = { x, z }; }); return ""; }
    if (c.t === "act") {
      const t = this.get(c.target); if (!t) return ""; let why = "";
      for (const e of mine(c.ids)) {
        const beast = e.kind === "dino", hands = !beast, thief = hands || DINO[e.species].steals || !!e.rider; // a rider can grab an egg from the saddle
        if (GIVES[t.kind] && (t.kind !== "farm" || (t.team === team && t.progress >= 1))) { if (!ripe(t, team)) { why = `This ${t.kind === "berry" ? "bush" : "tree"} is still growing`; continue; } if (can(e, t)) this.order(e, "gather", t.id); else this.order(e, "move", 0, t.x, t.z); }
        else if (t.kind === "egg" || (t.kind === "nest" && t.eggs.length) || (t.kind === "fire" && t.team !== team && t.eggs.length && ((hands && !spears(e)) || (beast && thief)))) { if (thief) this.order(e, "steal", t.id); else this.order(e, "move", 0, t.x, t.z); }
        else if (t.kind === "nest") why = "This nest is empty";
        else if (t.kind === "baby" && t.team === WILD) {
          if (!hands) continue; if (e.hasEgg) continue;
          if (!this.list(p => p.team === team && p.kind === "pen" && p.progress >= 1).length) { why = "Build a pen first"; continue; }
          if (this.herdOf(team) >= this.stalls(team)) { why = "Your pens are full. Build another pen"; continue; }
          if (this.res[team]!.food < K.tameFood) { why = `Taming needs ${K.tameFood} food`; continue; } this.order(e, "tame", t.id); return "";
        }
        else if (t.team === team && spears(e) && t.kind === "tower" && t.progress >= 1) this.order(e, "guard", t.id);
        else if (t.team === team && spears(e) && t.kind === "dino" && DINO[t.species].rides && !t.rider) { if (e.hasEgg) why = "Bring the egg home first"; else if (this.seat(t)) this.order(e, "ride", t.id); else why = "Make a saddle in your bag first"; }
        else if (t.team === team) { if (isBuilding(t) && unfinished(t) && builds(e, t.kind)) this.order(e, "build", t.id); else if (t.kind === "fire" && (e.carry || e.hasEgg)) this.order(e, "return", t.id); else this.order(e, "move", 0, t.x, t.z + RADIUS[t.kind] + 1); }
        else if (!this.foe(e, t)) { if (flies(t)) why = "Only hunters and guards can hit it: it flies"; } else if (hands && e.kind !== "hunter" && t.kind === "dino" && DINO[t.species].prey) { why = "It is too fast. Send a hunter"; } else { this.order(e, "attack", t.id); e.hunts = e.kind === "hunter" && t.kind === "dino" && !!DINO[t.species].prey; }
      }
      return why;
    }
    if (c.t === "breed") {
      const pens = this.list(e => e.team === team && e.kind === "pen" && e.progress >= 1); if (!pens.length) return "Build a pen first"; const place = pens.filter(p => !p.eggs.length && !this.list(u => u.order === "breed" && u.target === p.id).length); if (!place.length) return "The pen already has an egg"; if (this.herdOf(team) >= this.stalls(team)) return "Your pens are full. Build another pen";
      const r = this.list(e => e.team === team && e.kind === "dino" && !e.hasEgg && !e.rider && !["breed", "attack", "steal"].includes(e.order)).sort((a, b) => +c.ids.includes(b.id) - +c.ids.includes(a.id) || +(a.order !== "idle") - +(b.order !== "idle") || a.id - b.id), a = r.find(p => r.some(q => q !== p && q.species === p.species)), b = r.find(q => q !== a && q.species === a?.species); if (!a || !b) return "It takes two free adult animals of the same kind";
      if (this.res[team]!.food < COST.egg!.food) return "Not enough food"; this.pair(a, b, "breed", place.sort((p, q) => dist(p, a) - dist(q, a))[0]!); return "";
    }
    if (c.t === "build") {
      const u = mine(c.ids).filter(e => builds(e, c.kind)); if (!u.length) return "Select a gatherer first";
      if (c.kind === "wall") { const put: Ent[] = [], all = (c.spots ?? line(c.x, c.z, c.x2, c.z2)).filter(([x, z]) => this.canBuild("wall", x, z) && (team !== PLAYER || this.knows({ x, z }))); if (!all.length) return "There is no room here"; let no = ""; for (const [x, z] of all) { no = this.pay(team, COST.wall!); if (no) break; const b = this.add("wall", team, x, z, { progress: 0 }); b.hp = 10; put.push(b); } if (!put.length) return no; for (const e of u) this.order(e, "build", put.sort((p, q) => dist(p, e) - dist(q, e))[0]!.id); return no; }
      if (team === PLAYER && !this.knows(c)) return "Explore this place first"; if (!this.canBuild(c.kind, c.x, c.z, c.turn, team)) return "There is no room here";
      const no = this.pay(team, COST[c.kind]!); if (no) return no; if (c.kind === "gate") for (const [x, z] of gateTiles(c.x, c.z, !!c.turn)) for (const w of this.list(e => e.kind === "wall" && e.x === x && e.z === z)) this.remove(w); const b = this.add(c.kind, team, c.x, c.z, { progress: 0, turn: !!c.turn, face: c.face || undefined }); b.hp = 20; for (const e of u) this.order(e, "build", b.id); return "";
    }
    if (c.t === "plant") {
      const u = mine(c.ids).filter(e => e.kind === "gatherer" || e.kind === "farmer"); if (!u.length) return "Select a farmer or a gatherer first"; if (this.spare(c.seed, team) < 1) return `You have no ${c.seed} seeds left`; if (team === PLAYER && !this.knows(c)) return "Explore this place first"; if (!this.canPlant(c.x, c.z)) return "There is no room here";
      this.plots.push({ x: c.x, z: c.z, seed: c.seed, team }); for (const e of u) if (e.order !== "plant") { e.back = this.job(e); this.order(e, "plant"); } return "";
    }
    if (c.t === "turn") { for (const e of c.ids.map(i => this.get(i))) if (e && e.team === team && turns(e)) e.face = ((e.face ?? 0) + 1) % 4 || undefined; return ""; }
    if (c.t === "spikes") {
      const all = this.spikeless(c.ids, team); if (!all.length) return "These walls already have spikes"; const first = all[0]!, free = (e: Ent) => e.order === "idle" ? 0 : 1, g = this.list(e => e.team === team && e.kind === "gatherer" && !e.on && !e.hasEgg && !["family", "tame"].includes(e.order)).sort((a, b) => free(a) - free(b) || dist(a, first) - dist(b, first))[0]; if (!g) return "You need a free gatherer first";
      let no = "", n = 0; for (const w of all) { no = this.pay(team, COST.spikes!); if (no) break; w.spikes = 0; n++; } if (n) this.order(g, "build", first.id); return n ? "" : no;
    }
    if (c.t === "remove") { let why = ""; for (const e of c.ids.map(i => this.get(i))) { if (!e || e.team !== team || !isBuilding(e) || e.kind === "fire") continue; if (e.eggs.length) { why = "There is an egg in this pen"; continue; } const b = COST[e.kind]!, q = this.res[team]!; for (const k of ["food", "wood", "stone"] as const) q[k] += Math.floor((b[k] + (e.spikes === undefined ? 0 : COST.spikes![k])) / 2); this.events.push({ t: "die", x: e.x, z: e.z, team, kind: e.kind }); this.remove(e); } return why; }
    return "";
  }
  /** Finished walls without spikes that are joined to these ones, closest first. */
  spikeless(ids: number[], team = PLAYER) {
    const at = new Map<string, Ent>(); for (const e of this.list(e => e.team === team && isWall(e))) for (const [x, z] of e.kind === "gate" ? gateTiles(e.x, e.z, e.turn) : [[e.x, e.z]] as const) at.set(`${x},${z}`, e);
    const todo = ids.map(i => this.get(i)).filter((e): e is Ent => !!e && e.team === team && isWall(e)), seen = new Set(todo); for (let i = 0; i < todo.length; i++) { const e = todo[i]!; for (const [x, z] of e.kind === "gate" ? gateTiles(e.x, e.z, e.turn) : [[e.x, e.z]] as const) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const o = at.get(`${x! + a},${z! + b}`); if (o && !seen.has(o)) { seen.add(o); todo.push(o); } } }
    return todo.filter(e => e.kind === "wall" && e.progress >= 1 && e.spikes === undefined);
  }
  private pay(team: number, c: Cost) { const r = this.res[team]!; for (const k of ["food", "wood", "stone"] as const) if (r[k] < c[k]) return `Not enough ${k}`; r.food -= c.food; r.wood -= c.wood; r.stone -= c.stone; return ""; }
  canBuild(kind: Building, x: number, z: number, turn = false, team = PLAYER) { if (kind === "wall" || kind === "gate") return (kind === "wall" ? [[x, z] as const] : gateTiles(x, z, turn)).every(([a, b]) => this.free(a, b) || (kind === "gate" && !!this.list(e => e.kind === "wall" && e.team === team && e.x === a && e.z === b).length)) && !this.list(e => e.kind === "nest" && dist(e, { x, z }) < 2.4).length; const r = RADIUS[kind] + .3; for (let b = -r; b <= r; b += .5) for (let a = -r; a <= r; a += .5) if (Math.hypot(a, b) <= r && (!this.free(x + a, z + b) || this.ford(x + a | 0, z + b | 0))) return false; return !this.list(e => ((isBuilding(e) && !isWall(e)) || e.kind === "nest") && dist(e, { x, z }) < r + RADIUS[e.kind] + .8).length; }
  /** Seeds that are not already meant for a marked place. */
  spare(seed: Seed, team: number) { return this.bag[team]![seed] - this.plots.filter(p => p.seed === seed && p.team === team).length; }
  /** Plants need open ground, away from buildings and nests, and with room to walk between them. */
  canPlant(x: number, z: number, own?: Plot) { return this.free(x, z) && !this.ford(x | 0, z | 0) && !this.plots.some(p => p !== own && Math.hypot(p.x - x, p.z - z) < 1.4) && !this.list(e => (e.kind === "tree" || e.kind === "berry" ? 1.4 : isBuilding(e) || e.kind === "nest" ? RADIUS[e.kind] + 1.2 : 0) > dist(e, { x, z })).length; }
  private seeds(team: number, seed: Seed, n: number, e: Ent) { if (team === WILD) return; this.bag[team]![seed] += n; this.events.push({ t: "seed", seed, n, team, x: e.x, z: e.z }); }
  /** Is there a saddle for this one? */
  private seat(t: Ent) { return t.saddle || this.saddles[t.team]! > this.list(e => e.team === t.team && e.order === "ride" && !e.on && e.target !== t.id && !this.get(e.target)?.saddle).length; }
  /** Hunters standing on this tower. */
  crew(t: Ent) { return this.list(e => e.on === t.id); }
  /** Back on the ground, on the nearest free spot. */
  private down(e: Ent) { const m = this.get(e.on); e.on = 0; e.wind = 0; if (m) m.rider = 0; if (this.free(e.x, e.z, e.team) && !m) return; for (let r = 1; r < 6; r += .5) for (let a = 0; a < 6.3; a += .5) { const x = (m ?? e).x + Math.cos(a + 1.2) * r, z = (m ?? e).z + Math.sin(a + 1.2) * r; if (r >= (m ? radius(m) + .5 : 0) && this.free(x, z, e.team)) { e.x = x; e.z = z; return; } } }
  order(e: Ent, order: OrderType, target = 0, x = e.x, z = e.z, auto = false) { if (order !== "idle" && order !== "hide" && !auto) e.post = undefined; if (e.on) { this.down(e); if (order === "idle" || auto) { x = e.x; z = e.z; } } e.order = order; e.target = target; e.path = []; e.repath = 0; e.work = 0; e.goalX = x; e.goalZ = z; e.auto = auto; if (order === "move") { e.path = this.route(e, x, z, .5); if (!e.path.length) e.order = "idle"; } }

  // ---- one step of time
  step() {
    if (this.over) return; this.t += TICK; this.#farmers = this.list(e => e.kind === "farmer"); this.#diggers = this.list(e => e.kind === "dino" && e.species === "arthro" && e.team !== WILD);
    for (const e of [...this.ents.values()]) { if (!this.ents.has(e.id)) continue; e.age += TICK; if (isUnit(e)) this.unit(e); else if (isBuilding(e)) this.building(e); else if ((e.kind === "tree" || e.kind === "berry") && e.progress < 1) e.progress = Math.min(1, e.progress + TICK / (e.kind === "tree" ? K.treeGrow : K.berryGrow) * this.growth(e)); else if (e.kind === "carcass" && e.progress < 1) e.progress = Math.min(1, e.progress + TICK / K.bodyFades); /* the body goes first, then the meat is there */ else if (e.kind === "carcass" && e.age > K.meatStays) this.remove(e); }
    this.spread(); this.tribe(); this.weather(); this.herds(); this.craft(); if ((this.look -= TICK) <= 0) { this.look = .4; this.alarm(); this.watch(); this.holdBack(); this.shelter(); this.together(); this.decay(); this.lovers(); this.tend(); this.explore(); } if (this.plots.length && !this.list(e => e.team === PLAYER && e.order === "plant").length) this.plots = [];
  }
  /** How fast plants grow: twice as fast in the rain, not at all in the snow. A farmer close by makes them grow twice as fast, and an Arthropleura helps too. */
  private growth(e: Ent) { return (1 + this.rain) * (1 - this.snow) * (this.#farmers.some(f => dist(f, e) < K.farmerSees) ? 2 : 1) * (this.#diggers.some(f => dist(f, e) < K.farmerSees) ? K.soilHelps : 1); }
  private nextSky(): Sky { return this.t < 600 || this.rand() < { valley: .5, plains: .45, jungle: .85 }[this.land] ? "rain" : "snow"; }
  /** Your shaman, if you have one. There is never more than one. */
  shaman() { return this.list(e => e.team === PLAYER && e.kind === "shaman")[0]; }
  private weather() {
    this.prowl(); this.skyLeft -= TICK; if (this.skyLeft <= 0) this.change(this.sky !== "sun" ? "sun" : this.omen ?? this.nextSky());
    if (this.sky === "sun" && !this.omen && this.skyLeft < K.senseSky) { const s = this.shaman(); if (s) { this.omen = this.nextSky(); this.events.push({ t: "msg", x: s.x, z: s.z, text: `${this.people[s.who]?.name} feels ${this.omen} coming` }); } }
    const slide = (now: number, on: boolean, up: number, down: number) => Math.max(0, Math.min(1, now + (on ? TICK / up : -TICK / down))); this.rain = slide(this.rain, this.sky === "rain", 9, 11); this.snow = slide(this.snow, this.sky === "snow", 22, 26);
  }
  change(sky: Sky) { this.omen = null; this.sky = sky; this.skyLeft = sky === "sun" ? K.sunLasts * this.rr(.75, 1.25) * (this.land === "plains" ? 1.4 : 1) : K.rainLasts * this.rr(.75, 1.25); this.events.push({ t: "sky", x: 0, z: 0, text: sky === "rain" ? "Rain! Your people go inside. Plants grow faster, and Titanoboa roams" : sky === "snow" ? "Snow! Your people go inside. Dire wolves are hunting" : "The sky is clear again" }); if (sky === "snow") { this.visit("wolf", this.t > 900 ? 3 : 2, 24, 34); if (this.rand() < K.mammothsCome && this.visit("mammoth", 2, 20, 30)) this.events.push({ t: "msg", x: 0, z: 0, text: "Mammoths come with the snow. They are peaceful, but they protect their calf" }); } }
  /** On some nights a Smilodon hunts around your camp, but never on the first. */
  private prowl() { const now = Math.floor(this.t / K.dayLength + .12); if (this.night < .5 || this.prowled === now) return; this.prowled = now; if (now > 0 && this.rand() < K.smilodonComes && this.visit("smilodon", 1, 15, 24)) this.events.push({ t: "msg", x: 0, z: 0, text: "A Smilodon hunts near your camp tonight. Stay close to the fire" }); }
  /** Is it time for an animal that only visits to go home? */
  private leaves(e: Ent) { return !!e.den && (e.species === "smilodon" ? this.night < .2 : !!DINO[e.species].winter && this.sky !== "snow" && this.snow < .4); }
  /** Animals without a nest come close to your camp for a while. They bring a young one that can be tamed. */
  private visit(species: Species, n: number, from: number, to: number) {
    const f = this.fire(PLAYER); if (!f) return false; const wide = DINO[species].r * 1.5; const near = (x: number, z: number) => this.list(e => (e.kind === "nest" || isBuilding(e) || (isUnit(e) && e.team !== WILD)) && dist(e, { x, z }) < 9).length > 0;
    for (let k = 0; k < 200; k++) { const a = this.rr(0, 6.28), d = this.rr(from, to), x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d; if (!this.free(x, z) || near(x, z)) continue;
      const den = { x, z }; let first = 0; for (let i = 0; i < n; i++) { const w = this.add("dino", WILD, x + (i - (n - 1) / 2) * wide, z + (i % 2) * wide, { species, den, roams: species === "mammoth" || undefined }); first ||= w.id; } this.add("baby", WILD, x, z + 1.4, { species, home: first, genes: { size: this.rr(.9, 1.12), quick: this.rr(.9, 1.12), tint: this.rr(-.6, .6) } }); return true; }
    return false;
  }
  private craft() { const m = this.making; if (!m) return; m.left -= TICK; if (m.left > 0) return; this.making = null; if (m.item === "saddle") this.saddles[PLAYER]!++; else this.made[PLAYER]![m.item] = true; const f = this.fire(PLAYER); this.events.push({ t: "made", x: f?.x ?? 0, z: f?.z ?? 0, team: PLAYER, text: m.item === "saddle" ? "Saddle ready. Select a dinosaur and press Ride" : `${MAKE[m.item].name} ready: ${MAKE[m.item].does.toLowerCase()}` }); }
  private herd(x: number, z: number) { const n = this.rand() < .5 ? 2 : 3; for (let i = 0; i < n; i++) this.add("dino", WILD, x + (i - 1) * .9, z + (i % 2) * .8, { species: "dryo", den: { x, z } }); }
  /** Bigger animals pass by too, a bit further away. */
  private bigHerd(f: Ent) {
    if (this.list(e => !!e.roams && dist(e, f) < 60).length) return; const kinds = ({ plains: ["galli", "trike"], valley: ["para", "trike"], jungle: ["para"] } as const)[this.landAt(f.x, f.z)], species = kinds[this.rand() * kinds.length | 0]!, n = species === "trike" ? 2 : 3;
    for (let k = 0; k < 200; k++) { const a = this.rr(0, 6.28), d = this.rr(20, 32), x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d; if (!this.free(x, z) || !this.quiet(x, z, 14) || this.list(e => (isBuilding(e) || (isUnit(e) && e.team !== WILD)) && dist(e, { x, z }) < 12).length || !this.findPath(f.x, f.z + 2.6, x, z, 2, PLAYER).length) continue;
      for (let i = 0; i < n; i++) this.add("dino", WILD, x + (i - 1) * 2, z + (i % 2) * 1.8, { species, roams: true, den: { x, z } }); return; }
  }
  /** The oldest of a herd leads. It picks the next place to eat, around "at", and the others go with it. Whoever got lost comes back. */
  private follow(e: Ent, at: { x: number; z: number }, far: number) {
    if (this.rand() > TICK * .5) return; const d = e.den!, herd = this.list(o => o.kind === "dino" && o.team === WILD && o.species === e.species && !!o.den && o.den.x === d.x && o.den.z === d.z), lead = herd.reduce((a, b) => b.id < a.id ? b : a, e), near = (x: number, z: number, i: number) => this.order(herd[i]!, "move", 0, x + Math.cos(i * 2.4) * (radius(e) * 2 + .6), z + Math.sin(i * 2.4) * (radius(e) * 2 + .6));
    if (lead !== e) { if (dist(lead, e) > radius(e) * 4 + 2.5 && lead.order !== "attack") near(lead.x, lead.z, herd.indexOf(e)); return; }
    if (this.rand() > .3) return; const x = at.x + this.rr(-far, far), z = at.z + this.rr(-far, far); if (!this.free(x, z) || !this.quiet(x, z, 9)) return; this.order(e, "move", 0, x, z); herd.forEach((o, i) => { if (o !== e && o.order === "idle" && !(o.scared && o.scared > this.t) && !(o.calmed && o.calmed > this.t)) near(x, z, i); });
  }
  /** Eats and walks about with its herd. It only fights back or runs. */
  private roam(e: Ent) {
    const n = e.den!; if (e.order === "attack") { const t = this.get(e.target); if (t && this.foe(e, t) && dist(e, n) < 17) return this.fight(e, t); e.wind = 0; return this.order(e, "move", 0, n.x + this.rr(-3, 3), n.z + this.rr(-3, 3)); }
    if (e.order === "move") { this.walk(e); if (!e.path.length) this.idle(e); return; } e.moving = false; this.follow(e, n, K.herdWalks);
  }
  /** One of its kind is hurt: the others close by come to help, or run away. */
  private kin(t: Ent, by: Ent) {
    const help = DINO[t.species].kin === "help"; for (const o of this.list(o => o.kind === "dino" && o.team === WILD && o.species === t.species && dist(o, t) < K.kinSight && (o !== t || (!help && !!t.roams)))) {
      if (help) { if (o.order !== "attack" && this.foe(o, by)) this.order(o, "attack", by.id); } else if (DINO[o.species].prey) { if (!o.auto) this.bolt(o, by); } else if (!o.scared || o.scared < this.t) { o.wind = 0; o.scared = this.t + K.scaredFor; this.bolt(o, by, true); }
    }
  }
  /** Hunters close to a hunter who is fighting an animal join in. */
  private together() { const u = this.list(e => e.team === PLAYER && e.kind === "hunter" && !e.on), busy = u.filter(e => e.order === "attack"); for (const e of u) if (e.order === "idle" && !e.meet && !e.post && e.hp > e.max * .35) { const o = busy.find(o => dist(o, e) < K.teamSight && this.get(o.target)?.kind === "dino" && this.foe(e, this.get(o.target)!)); if (o) this.order(e, "attack", o.target, e.x, e.z, true); }
    for (const e of this.list(e => e.team === PLAYER && e.kind === "dino" && (e.species === "raptor" || e.species === "smilodon") && e.order === "idle" && !e.post && !e.rider && !e.hasEgg && e.hp > e.max * .5)) { const o = busy.filter(o => { const t = this.get(o.target); return t?.kind === "dino" && !DINO[t.species].boss && this.foe(e, t) && dist(o, e) < K.packSight; }).sort((a, b) => dist(a, e) - dist(b, e))[0]; if (o) this.order(e, "attack", o.target, e.x, e.z, true); } // a Utahraptor or a Smilodon hunts with them, but not a giant
  }
  /** Small herds wander close to your camp now and then. */
  private herds() {
    this.nextHerd -= TICK; if (this.nextHerd > 0) return; this.nextHerd = K.herdEvery; const f = this.fire(PLAYER); if (f) this.bigHerd(f); if (!f || this.list(e => e.kind === "dino" && e.team === WILD && !!DINO[e.species].prey && dist(e, f) < 45).length > 3) return;
    for (let k = 0; k < 300; k++) { const a = this.rr(0, 6.28), d = this.rr(12, 22), x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d; if (!this.free(x, z) || !this.quiet(x, z, k < 200 ? 15 : 12) || this.list(e => (e.kind === "nest" || isBuilding(e) || (isUnit(e) && e.team !== WILD)) && dist(e, { x, z }) < 7).length || !this.findPath(f.x, f.z + 2.6, x, z, 2, PLAYER).length) continue;
      return this.herd(x, z); }
  }
  private quiet(x: number, z: number, d: number) { return !this.list(e => e.kind === "nest" && dist(e, { x, z }) < d).length; }
  /** Eats, looks up, and runs when a hunter comes too close or a spear hits. */
  private graze(e: Ent) {
    if (e.order === "move") { this.walk(e); if (!e.path.length) { e.auto = false; e.back = this.t + 3; this.idle(e); } return; } e.moving = false; const t = this.t > e.back && this.nearest(e, K.preySight, o => o.team !== WILD && grown(o) && !o.on); if (t) return this.bolt(e, t);
    if (e.den) this.follow(e, e, 5); else if (this.rand() < TICK * .25) this.order(e, "move", 0, e.x + this.rr(-3, 3), e.z + this.rr(-3, 3));
  }
  private bolt(e: Ent, from: { x: number; z: number }, any = false) { const a = Math.atan2(e.z - from.z, e.x - from.x); for (const [turn, far] of [[0, 7], [.5, 7], [-.5, 7], [1.1, 6], [-1.1, 6], [1.8, 5], [-1.8, 5]] as const) { const x = e.x + Math.cos(a + turn) * far, z = e.z + Math.sin(a + turn) * far; if (!this.free(x, z) || (!any && !this.quiet(x, z, 11))) continue; this.order(e, "move", 0, x, z, true); if (e.path.length) return; } e.back = this.t + 1; }
  /** How far the firelight reaches. Rain makes it smaller. */
  private light() { return K.fireLight * (1 - .35 * this.rain); }
  private spread() {
    const u = this.list(e => isUnit(e) && !e.on);
    for (let i = 0; i < u.length; i++) for (let j = i + 1; j < u.length; j++) { const a = u[i]!, b = u[j]!, r = flies(a) !== flies(b) ? 0 : (radius(a) + radius(b)) * .8, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d >= r) continue; const p = (r - d) * .25, nx = d > .01 ? dx / d : Math.cos(a.id), nz = d > .01 ? dz / d : Math.sin(a.id); if (this.free(a.x - nx * p, a.z - nz * p, a.team, swims(a))) { a.x -= nx * p; a.z -= nz * p; } if (this.free(b.x + nx * p, b.z + nz * p, b.team, swims(b))) { b.x += nx * p; b.z += nz * p; } }
  }
  speed(e: Ent) { const s = e.kind === "dino" ? DINO[e.species].speed : e.kind === "hunter" ? K.hunterSpeed : e.kind === "scout" ? K.scoutSpeed : e.kind === "baby" || e.kind === "child" ? K.babySpeed : K.gathererSpeed; return s * e.genes.quick * (e.kind === "scout" ? this.skill(e) : 1) * (e.rush && e.order === "attack" ? 1.9 : 1) * (e.hasEgg ? .85 : 1) * (e.rider ? 1.1 : 1) * (e.order === "hide" ? K.runs : e.order === "idle" && e.team === PLAYER && e.species !== "anky" && e.kind !== "child" && e.kind !== "baby" ? .5 : 1) * (e.kind === "dino" && DINO[e.species].prey && !e.auto ? .35 : e.roams && e.order === "move" && !e.auto ? .45 : 1) * (flies(e) ? 1 : 1 - (e.kind !== "dino" && e.kind !== "baby" && this.made[e.team]?.clothes ? 0 : swims(e) ? .5 : (e.kind === "dino" || e.kind === "baby") && DINO[e.species].winter ? 0 : .2) * this.snow); } // cold slows a snake the most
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
  private foe(a: Ent, b: Ent) { return b.team !== a.team && (!b.on || (b.order === "guard" && (spears(a) || flies(a)))) && (isUnit(b) || (isBuilding(b) && b.team !== WILD)) && b.kind !== "baby" && b.kind !== "child" && (!flies(b) || spears(a) || flies(a)); }

  private unit(e: Ent) {
    e.cool = Math.max(0, e.cool - TICK); e.stuck = Math.max(0, e.stuck - TICK); const own = this.fire(e.team);
    if (own && e.hp < e.max && dist(e, own) < this.light()) e.hp = Math.min(e.max, e.hp + TICK * 2.5);
    if (rival(e) && this.tribeOf(e)?.gone) { this.dropEgg(e); this.walk(e); if (!e.path.length || e.age > e.back) this.remove(e); return; }
    if (e.on) return this.perch(e); if (e.kind === "baby") return this.baby(e, own); if (e.kind === "child") return this.child(e, own);
    if (e.team === WILD) return this.wild(e);
    if (rival(e) && e.scared) { // runs from the spirit fire, and then goes on with what it was doing
      if (e.scared < this.t) { e.scared = undefined; e.path = []; } else { const f = this.fire(PLAYER); if (!e.path.length && f) { const a = Math.atan2(e.z - f.z, e.x - f.x); for (const turn of [0, .5, -.5, 1, -1]) { const x = e.x + Math.cos(a + turn) * 7, z = e.z + Math.sin(a + turn) * 7; if (this.free(x, z, e.team) && (e.path = this.route(e, x, z, .5)).length) break; } } this.walk(e); return; }
    }
    const t = this.get(e.target);
    switch (e.order) {
      case "idle": {
        e.moving = false; if (e.hasEgg && own) return this.order(e, "return", own.id);
        if (e.kind === "guard") { const f = this.intruder(e, own); if (f) return this.order(e, "attack", f.id, e.x, e.z, true); } else if (e.kind === "hunter" || e.kind === "dino") { const f = this.nearest(e, e.species === "anky" ? 11 : 6.5, o => this.foe(e, o) && isUnit(o) && (o.team !== WILD || o.order === "attack")) ?? (this.watches(e) && own && this.nearest(e, 24, o => rival(o) && isUnit(o) && this.foe(e, o) && dist(o, own) < 20)); if (f) this.order(e, "attack", f.id, e.x, e.z, true); } if (e.team === PLAYER && e.order === "idle") this.leisure(e, own); return;
      }
      case "move": this.walk(e); if (!e.path.length) { if (dist(e, { x: e.goalX, z: e.goalZ }) > 9) { const p = this.route(e, e.goalX, e.goalZ, .5), z = p.at(-1); if (z && Math.hypot(z[0] - e.goalX, z[1] - e.goalZ) < dist(e, { x: e.goalX, z: e.goalZ }) - 2) { e.path = p; return; } } this.idle(e); } return;
      case "gather": {
        if (t?.kind === "carcass" && t.progress < 1) { this.approach(e, t, RADIUS.carcass + 1.15); return; } // wait beside the body
        const k = t && ripe(t, e.team) ? GIVES[t.kind] : undefined; if (!t || !k) { const want = e.kind === "dino" ? DINO[e.species].gives : e.carry ?? (e.kind === "farmer" ? "food" : "wood"), n = this.nearest(e, 13, o => (e.kind === "hunter" ? o.kind === "carcass" : GIVES[o.kind] === want) && ripe(o, e.team) && can(e, o) && o.left >= 1); if (n) this.order(e, "gather", n.id); else if (e.amount && own) this.order(e, "return", own.id); else this.idle(e); return; }
        if (e.carry !== k) { e.carry = k; e.amount = 0; }
        const by = (t.kind === "farm" ? 1.5 : RADIUS[t.kind] + 1.15) + (e.kind === "dino" ? DINO[e.species].long * .8 : 0); if (!this.approach(e, t, by) && (e.path.length || dist(e, t) > by + .9)) { if (!e.path.length && e.repath < .1) this.idle(e); return; } // someone may have nudged them a little: keep working
        const meat = t.kind === "carcass", q = Math.min(t.left, TICK * this.skill(e) * (e.kind === "farmer" && !meat ? K.farmerSpeed : 1) * (e.kind === "dino" ? 2.2 : this.made[e.team]?.tools ? 1.25 : 1) * (meat ? K.meatSpeed : k === "food" ? K.gatherFood : k === "wood" ? K.gatherWood : K.gatherStone)); e.work += TICK; e.amount += q; t.left -= q; if (meat) t.age = 0; if (meat && t.pack && (t.left <= 0 || e.amount >= K.meatCarry)) { e.pack = { hide: (e.pack?.hide ?? 0) + t.pack.hide, bone: (e.pack?.bone ?? 0) + t.pack.bone, trophy: t.pack.trophy ?? e.pack?.trophy }; t.pack = null; } if (t.left <= 0 && t.kind !== "farm") { if (t.kind === "tree") this.seeds(e.team, "tree", K.seedsPerTree, t); this.remove(t); } /* used up is gone for good: only farms go on, and what you plant */ if (t.kind === "berry") { const n = this.picked[e.team]! + q; this.picked[e.team] = n % K.berriesPerSeed; if (n >= K.berriesPerSeed) this.seeds(e.team, "berry", 1, t); }
        if (e.amount >= (meat ? K.meatCarry : K.carry * (e.kind === "dino" ? 3 : 1)) && own) { const id = t.id; this.order(e, "return", own.id); e.home = id; } return;
      }
      case "fish": {
        const b = e.bank; if (!own || !b) return this.idle(e);
        if (dist(e, b) > .8) { e.repath -= TICK; if (!e.path.length && e.repath <= 0) { e.path = this.route(e, b.x, b.z, .4); e.repath = 2; if (!e.path.length) { e.bank = undefined; return this.idle(e); } } this.walk(e); return; }
        e.path = []; e.moving = false; e.dir = Math.atan2(b.wz - e.z, b.wx - e.x); if (e.carry !== "food") { e.carry = "food"; e.amount = 0; }
        e.work += TICK; e.amount += TICK * K.fishFood * this.skill(e) * (this.made[e.team]?.tools ? 1.25 : 1); if (e.amount >= K.fishCarry) this.order(e, "return", own.id); return;
      }
      case "return": {
        if (!own) return this.idle(e); if (!this.approach(e, own, 2.5)) return;
        if (e.hasEgg) { e.hasEgg = false; own.eggs.push({ ...e.held!, left: K.hatchTime }); if (e.team === PLAYER) this.stats.stolen++; this.events.push({ t: "save", x: own.x, z: own.z, team: e.team, text: e.team === PLAYER ? `${DINO[e.held!.species].name} egg safe by the fire` : undefined }); }
        if (e.pack) { const p = e.pack, q = this.stuff[e.team]!; e.pack = null; q.hide += p.hide; q.bone += p.bone; if (e.team === PLAYER && e.kind !== "scout") this.hunted++; if (p.tree) this.seeds(e.team, "tree", p.tree, own); if (p.berry) this.seeds(e.team, "berry", p.berry, own); for (const [n, w] of [[p.hide, "hide"], [p.bone, "bone"]] as const) if (n) this.events.push({ t: "stuff", x: own.x, z: own.z, team: e.team, n, text: undefined, res: w === "hide" ? "food" : "stone", who: w === "hide" ? 0 : 1 }); if (p.trophy && e.team === PLAYER && !this.trophies.includes(p.trophy)) { this.trophies.push(p.trophy); this.events.push({ t: "made", x: own.x, z: own.z, team: PLAYER, text: p.trophy === "rex" ? "T. rex trophy: your whole tribe hits 10% harder" : "Titanoboa trophy: your whole tribe takes 10% less damage" }); } }
        if (e.kind === "hunter") { if (e.carry) { this.res[e.team]![e.carry] += Math.round(e.amount); this.events.push({ t: "gain", x: own.x, z: own.z, team: e.team, res: e.carry, n: Math.round(e.amount) }); e.amount = 0; e.carry = null; } const c = this.get(e.home); e.home = 0; if (c?.kind === "carcass") return this.order(e, "gather", c.id); if (e.hunts) { const n = this.nearest(e, 24, o => o.kind === "dino" && o.team === WILD && !!DINO[o.species].prey); if (n) return this.order(e, "attack", n.id); e.hunts = false; } return this.idle(e); }
        if (e.carry) { this.res[e.team]![e.carry] += Math.round(e.amount); this.events.push({ t: "gain", x: own.x, z: own.z, team: e.team, res: e.carry, n: Math.round(e.amount) }); e.amount = 0; const back = e.home; e.home = 0; if (e.free && e.kind === "dino" && e.species === "para" && this.helpers(own).length > 1) return this.order(e, "haul"); if (e.free) { const o = this.chore(e, own); if (o) return this.order(e, "gather", o.id); } if (back && gives(e, e.carry)) { const c = e.carry; this.order(e, "gather", back); e.carry = c; return; } } if (e.kind === "scout" && e.hunts) { e.back = 0; return this.order(e, "explore"); } if (e.kind === "fisher" && e.hunts && this.toWater(e, own)) return; return this.idle(e);
      }
      case "hide": { // into a tent with room, or else to the fire
        const bed = t?.kind === "hut" && t.progress >= 1 && this.crew(t).length < K.perTent ? t : this.bed(e), to = bed ?? own, foe = this.threat(e, 10); if (!to) return this.idle(e); e.target = to.id;
        const there = this.approach(e, to, RADIUS[to.kind] + 1.4); if (there && bed) { e.on = bed.id; e.work = 0; e.wind = 0; return; } if (there && foe && dist(e, foe) < radius(foe) + 1.8) return this.fight(e, foe); // nowhere left to run
        e.work = foe || this.tired(e) || this.hides(e) ? 0 : e.work + TICK; if (e.work > 6 && !e.moving) this.calm(e); return;
      }
      case "ritual": return this.dance(e, own);
      case "haul": return this.haul(e, own);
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
        if (!this.approach(e, t, RADIUS[t.kind] + 1.0)) { if (rival(e)) this.breakIn(e); return; } e.work += TICK; if (e.work < 1.2) return;
        e.held = t.kind === "egg" ? t.held : t.eggs.pop()!; if (t.kind === "egg") this.remove(t); e.hasEgg = true; e.carry = null; e.amount = 0; this.events.push({ t: "steal", x: e.x, z: e.z, team: e.team });
        if (t.team === PLAYER) { this.stats.lostEggs++; this.events.push({ t: "msg", x: e.x, z: e.z, text: "They stole an egg! Catch the thief" }); } if (own) this.order(e, "return", own.id); return;
      }
      case "tame": {
        if (!t || t.team !== WILD || t.kind !== "baby") return this.idle(e); if (!this.approach(e, t, 1.3)) return; if (!e.work) for (const o of this.list(o => !!o.roams && o.species === t.species && o.order !== "attack" && !(o.calmed && o.calmed > this.t) && dist(o, t) < K.kinSight)) this.order(o, "attack", e.id); e.work += TICK; /* the herd protects its young */ if (e.work < K.tameTime) return;
        if (this.res[e.team]!.food >= K.tameFood && this.herdOf(e.team) < this.stalls(e.team)) { this.res[e.team]!.food -= K.tameFood; t.team = e.team; t.age = 0; if (e.team === PLAYER) this.stats.tamed++; this.events.push({ t: "tame", x: t.x, z: t.z, team: e.team, species: t.species }); } return this.idle(e);
      }
      case "build": {
        if (t?.kind === "farm" && t.progress >= 1) return this.order(e, "gather", t.id); if (!t || !unfinished(t)) { const n = this.nearest(e, 12, o => o.team === e.team && isBuilding(o) && unfinished(o)); if (n) this.order(e, "build", n.id); else this.idle(e); return; }
        if (!this.approach(e, t, RADIUS[t.kind] + 1.3)) return; e.work += TICK; if (t.progress >= 1) { t.spikes = Math.min(1, t.spikes! + TICK / BUILD.spikes!); if (t.spikes >= 1) this.events.push({ t: "built", x: t.x, z: t.z, team: t.team, kind: t.kind }); return; } const pace = TICK / (BUILD[t.kind] ?? 12); t.progress = Math.min(1, t.progress + pace); t.hp = Math.min(t.max, t.hp + t.max * pace); if (t.progress >= 1) this.events.push({ t: "built", x: t.x, z: t.z, team: t.team, kind: t.kind }); return;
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
        const family = e.order === "family", ok = (family ? this.pop(e.team) <= this.cap(e.team) : this.herdOf(e.team) <= this.stalls(e.team)) && !this.pay(e.team, COST[family ? "child" : "egg"]!); if (ok && family) this.birth(e.team, e.x, e.z, e.girl ? [e.who, m.who] : [m.who, e.who]); if (ok && !family) this.lay(t, e, m);
        this.resume(e); this.resume(m); return;
      }
      case "attack": {
        if (!t || !this.foe(e, t)) { e.wind = 0; const c = e.kind === "hunter" && e.team === PLAYER && !this.nearest(e, 10, o => this.foe(e, o) && isUnit(o) && (o.team !== WILD || o.order === "attack")) && this.nearest(e, 9, o => o.kind === "carcass"); return c ? this.order(e, "gather", c.id) : this.idle(e); } // after a hunt, the meat comes home too
        if (e.kind === "guard" && e.auto && dist(e, e.post ?? own ?? e) > K.guardReach + 4) { e.wind = 0; return this.idle(e); } // the camp comes first
        if (((this.watches(e) && e.species === "trike" && rival(t)) || this.jumps(e)) && isUnit(t) && dist(e, t) > (this.jumps(e) ? 3 : 5) && !e.rush && this.t - (e.rushed ?? -99) > 8) { e.rush = true; e.rushed = this.t; }
        if (e.auto && dist(e, { x: e.goalX, z: e.goalZ }) > (this.watches(e) ? 26 : e.kind === "dino" && (e.species === "raptor" || e.species === "smilodon") ? 34 : 14)) return this.idle(e); this.fight(e, t); return;
      }
    }
  }
  /** Triceratops guards the camp, unless you sent it somewhere or someone rides it. */
  private watches(e: Ent) { return e.team === PLAYER && e.kind === "dino" && (e.species === "trike" || e.species === "stego") && !e.post && !e.rider; }
  /** What a shaman taught them, or their parents. 1 is normal. */
  private skill(e: Ent) { return 1 + (this.people[e.who]?.skill ?? 0); }
  /** Goes to whoever is hurt near the fire, and heals them slowly. */
  private heal(e: Ent, own: Ent) {
    const hurt = this.list(o => o.team === e.team && o !== e && isUnit(o) && !o.on && o.hp < o.max - .5 && (e.post ? dist(o, e) < K.shamanReach : dist(o, own) < 24)), t = hurt.sort((a, b) => dist(a, e) - dist(b, e))[0]; e.mends = undefined; if (!t) return false;
    if (dist(t, e) > (e.post ? K.shamanReach : 2.4)) { this.approach(e, t, 2); if (dist(t, e) > K.shamanReach) return true; } else { e.path = []; e.moving = false; e.dir = Math.atan2(t.z - e.z, t.x - e.x); } e.mends = t.id; t.hp = Math.min(t.max, t.hp + TICK * K.shamanHeals * this.skill(e)); return true;
  }
  /** Dances around the fire. The sky does not always listen. */
  private dance(e: Ent, own?: Ent) {
    if (!own) return this.idle(e); if (!e.work && !this.approach(e, own, 4)) return; e.work += TICK; if (e.path.length) this.walk(e); else { const a = Math.atan2(e.z - own.z, e.x - own.x) + .7, x = own.x + Math.cos(a) * 2.8, z = own.z + Math.sin(a) * 2.8; if (this.free(x, z, e.team)) e.path = [[x, z]]; else e.moving = false; }
    if (e.work < K.ritualTime) return; this.idle(e); if (this.t < this.ritualAt || this.res[e.team]!.food < K.ritualFood) return; this.res[e.team]!.food -= K.ritualFood; this.ritualAt = this.t + K.ritualRest;
    if (this.rand() < K.ritualWorks) this.change(this.sky === "sun" ? "rain" : "sun"); else this.events.push({ t: "msg", x: e.x, z: e.z, text: "The sky did not listen this time" });
  }
  /** Jobs some dinosaurs do on their own. */
  private duty(e: Ent, own: Ent) {
    if (e.species === "para" && (e.load || this.helpers(own).length > 1)) { this.order(e, "haul"); return true; }
    if (e.species === "ptera" && e.work > K.idleWork && this.night < .3 && !this.raided && e.hp > e.max * .6) { this.order(e, "explore"); e.back = 0; return true; } // it rests at night
    if (e.species === "arthro") { // crawls around a farm, or else around young plants
      const all = this.list(o => (o.kind === "farm" && o.team === e.team && o.progress >= 1) || ((o.kind === "tree" || o.kind === "berry") && o.progress < 1 && dist(o, own) < 20)), taken = (o: Ent) => this.#diggers.some(q => q.id < e.id && q.team === e.team && q.target === o.id), at = all.filter(o => !taken(o)).sort((a, b) => +(b.kind === "farm") - +(a.kind === "farm") || dist(a, own) - dist(b, own))[0]; if (!at) return false; e.target = at.id;
      if (e.path.length) { this.walk(e); return true; } e.moving = false; if (dist(e, at) > 4 ? this.rand() < TICK * 2 : this.rand() < TICK * .15) { const a = this.rr(0, 6.28), x = at.x + Math.cos(a) * 2.8, z = at.z + Math.sin(a) * 2.8; if (this.free(x, z, e.team)) e.path = this.route(e, x, z, .5); } return true;
    }
    if (e.species === "anky") { // stands at the edge of the camp, on the side the danger comes from
      const foe = this.nearest(own, 40, o => rival(o) && isUnit(o) && o.order !== "idle"), far = foe ?? this.rivals().sort((a, b) => dist(a, own) - dist(b, own))[0]; if (!far) return false;
      const n = this.list(o => o.team === e.team && o.kind === "dino" && o.species === "anky" && o.id < e.id).length, a = Math.atan2(far.z - own.z, far.x - own.x) + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * .35;
      if (e.path.length) { this.walk(e); return true; } if (this.rand() < TICK * 2) for (const r of [9, 8, 10, 7, 6]) { const x = own.x + Math.cos(a) * r, z = own.z + Math.sin(a) * r; if (dist(e, { x, z }) < 1.6) break; if (this.free(x, z, e.team)) { e.path = this.route(e, x, z, .5); break; } } if (!e.path.length) e.dir = a; return true;
    }
    return false;
  }
  /** People who gather too far from the fire. */
  private helpers(own: Ent) { return this.list(o => o.team === own.team && isPerson(o) && !spears(o) && !o.pack && (o.order === "gather" || o.order === "fish" || (o.order === "return" && !!o.carry && !o.hasEgg)) && dist(o, own) > K.haulFrom); }
  /** Walks with the gatherers and takes what they have, so they can go on. When it is full, or they are done, it goes home. */
  private haul(e: Ent, own?: Ent) {
    if (!own) return this.idle(e); const l = e.load ?? { food: 0, wood: 0, stone: 0 }, full = () => l.food + l.wood + l.stone, all = this.helpers(own); if (full() > K.haul - 6 || !all.length) e.work = 1;
    if (e.work) { // on the way home
      if (!full()) { e.load = undefined; return this.idle(e); } if (!this.approach(e, own, 2.8)) return;
      let i = 0; for (const k of ["food", "wood", "stone"] as const) if (l[k] >= 1) { this.res[e.team]![k] += Math.round(l[k]); this.events.push({ t: "gain", x: own.x + i++ * .9, z: own.z, team: e.team, res: k, n: Math.round(l[k]) }); } e.load = undefined; e.work = 0; if (!all.length) this.idle(e); return;
    }
    for (const o of all) if (o.carry && o.amount >= K.carry * .6 && dist(o, e) < 5) { l[o.carry] += o.amount; o.amount = 0; e.load = l; if (o.order === "return" && o.kind === "fisher" && o.bank) this.order(o, "fish"); else if (o.order === "return" && o.home) { const c = o.carry; this.order(o, "gather", o.home); o.carry = c; } }
    const next = this.get(e.target), to = next && all.includes(next) && next.amount > 1 ? next : all.sort((a, b) => b.amount - a.amount || dist(a, e) - dist(b, e))[0]; if (to) { e.target = to.id; this.approach(e, to, 3.2); }
  }
  /** Who a guard goes after: raiders near the camp, and wild animals that attack someone. Guards go no further than this from the fire, or from where you sent them. */
  private intruder(e: Ent, own?: Ent) { const at = e.post ?? own ?? e; return this.nearest(e, K.guardSees, o => this.foe(e, o) && isUnit(o) && dist(o, at) < K.guardReach && (rival(o) || (o.order === "attack" && this.get(o.target)?.team === e.team))); }
  /** Raiders cannot walk past an Ankylosaurus: they have to fight it first. */
  private holdBack() { for (const a of this.list(e => e.team === PLAYER && e.kind === "dino" && e.species === "anky" && !e.rider)) for (const o of this.list(o => rival(o) && isUnit(o) && !o.on && !flies(o) && o.order === "attack" && o.target !== a.id && dist(o, a) < K.blocks && this.get(o.target)?.species !== "anky" && this.foe(o, a))) this.order(o, "attack", a.id); }
  /** Nobody just stands around: workers find work, scouts explore, hunters bring in meat, and the rest walk about. Where you sent them, they wait longer first. */
  private leisure(e: Ent, own?: Ent) {
    if (!own) return; if (e.kind === "shaman" && !e.meet && this.heal(e, own)) return; if (e.kind === "dino" && !e.post && !e.rider && this.duty(e, own)) return; if (e.meet) { if (e.post && dist(e, e.post) > 1.5 && !e.path.length && this.rand() < TICK) e.path = this.route(e, e.post.x, e.post.z, .5); this.walk(e); if (!e.moving) e.dir = Math.atan2(own.z - e.z, own.x - e.x); return; } // everyone looks at the fire
    e.work += TICK; if (e.path.length) this.walk(e); const at = e.post ?? own, slow = this.rand() < TICK; // about once a second
    if (slow && e.kind !== "shaman" && e.work > (e.post ? 3 : 1) * K.idleWork) { if (e.kind === "scout") { if (!e.post) { e.hunts = true; e.back = 0; return this.order(e, "explore"); } } else if (e.kind === "fisher") { if (!e.post && this.toWater(e, own)) return; } else { const o = this.chore(e, own); if (o) { e.free = true; return this.order(e, "gather", o.id); } } }
    if (e.path.length || this.rand() > TICK * .3) return; const a = this.rr(0, 6.28), r = e.post ? this.rr(.5, 2.5) : e.kind === "guard" ? this.rr(7, 10) : this.rr(3, 8.5), x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r; if (this.free(x, z, e.team)) e.path = this.route(e, x, z, .5);
  }
  /** Sends a fisher to a dry place next to water: the one from before, or else the closest one to "at" that is safe, that you have seen, and where nobody fishes yet. */
  private toWater(e: Ent, at: { x: number; z: number }, far = K.fishFar): boolean {
    if (!e.bank) {
      const others = this.list(o => o !== e && o.kind === "fisher" && !!o.bank && (o.order === "fish" || o.hunts)).map(o => o.bank!), all: NonNullable<Ent["bank"]>[] = [], X = Math.floor(at.x), Z = Math.floor(at.z);
      for (let j = Z - far; j <= Z + far; j++) for (let i = X - far; i <= X + far; i++) { const b = { x: i + .5, z: j + .5, wx: 0, wz: 0 }; if (dist(b, at) > far || !this.knows(b) || !this.free(b.x, b.z)) continue; for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (this.knows({ x: b.x + a, z: b.z + c }) && this.tile(i + a, j + c) === 1) { b.wx = b.x + a; b.wz = b.z + c; } if (b.wx) all.push(b); }
      e.bank = all.filter(b => others.every(o => dist(o, b) > 2.2)).sort((a, b) => dist(a, at) - dist(b, at)).filter((_, i) => i % 4 === 0).slice(0, 12).find(b => { if (!this.quiet(b.x, b.z, K.guardSight + 3)) return false; const p = this.route(e, b.x, b.z, .4).at(-1); return dist(e, b) < 1 || (!!p && (dist(e, b) > 100 || Math.hypot(p[0] - b.x, p[1] - b.z) < 1.2)); });
    }
    if (!e.bank) return false; this.order(e, "fish"); e.hunts = true; return true;
  }
  /** Something useful to do near the fire: whatever the tribe has least of and nobody is working on yet. */
  private chore(e: Ent, own: Ent) {
    const beast = e.kind === "dino", kinds: Res[] = e.kind === "hunter" ? ["food"] : beast ? DINO[e.species].gives ? [DINO[e.species].gives!] : [] : e.kind === "farmer" ? ["food"] : e.kind === "fisher" || e.kind === "guard" ? [] : ["food", "wood", "stone"]; if (!kinds.length) return; const busy = this.list(o => o.team === e.team && (o.order === "gather" || o.order === "return")), near = this.list(o => ripe(o, e.team) && o.left >= 1 && can(e, o) && (o.kind === "carcass") === (e.kind === "hunter") && dist(o, own) < 24 && this.knows(o) && this.quiet(o.x, o.z, K.guardSight + 2));
    const need = (k: Res) => this.res[e.team]![k] + 40 * busy.filter(o => o.carry === k || GIVES[this.get(o.target)?.kind ?? "fire"] === k).length; for (const k of kinds.sort((a, b) => need(a) - need(b))) { const o = near.filter(o => GIVES[o.kind] === k).sort((a, b) => dist(a, e) - dist(b, e))[0]; if (o) return o; }
  }
  /** From the horn until the raiders are dead, back home or gone. Also when another tribe's fighters are in your camp. */
  get raided() { const f = this.fire(PLAYER); return !!f && this.list(e => rival(e) && isUnit(e) && !this.tribeOf(e)?.gone && (dist(e, f) < 20 || (e.raids !== undefined && this.t - e.raids < 150 && e.order !== "idle"))).length > 0; }
  /** How dark it is, from 0 to 1. */
  get night() { const day = (this.t / K.dayLength + .12) % 1; return Math.max(0, Math.min(1, Math.min((day - .55) / .1, (.97 - day) / .08))); }
  /** Two meet at a tent or a pen. It is paid for when it happens, so nothing is lost if they are interrupted. */
  private pair(a: Ent, b: Ent, order: "family" | "breed", place: Ent) { for (const e of [a, b]) { const back = this.job(e); this.order(e, order, place.id); e.back = back; } a.mate = b.id; b.mate = a.id; }
  /** Children come on their own: at night, when there is room in a tent and food, and two healthy people of the same age group who are not family are free. Each couple has a chance, once a night. */
  private lovers() {
    if (this.night < .5 || this.rand() > K.childChance * .4) return; const own = this.fire(PLAYER), tents = this.list(e => e.team === PLAYER && e.kind === "hut" && e.progress >= 1), now = Math.floor(this.t / K.dayLength + .12); if (!own || !tents.length || this.pop(PLAYER) >= this.cap(PLAYER) || this.res[PLAYER]!.food < COST.child!.food) return;
    const kids = (a: Ent, b?: Ent) => this.people.filter(p => (p.mum === a.who || p.dad === a.who) && (!b || p.mum === b.who || p.dad === b.who)).length, all = this.list(e => e.team === PLAYER && isPerson(e) && !!this.people[e.who]), fits = (a: Ent, b: Ent) => this.match(a, b) && kids(a, b) < 4, by = (a: Ent, b: Ent) => kids(a) - kids(b);
    const free = all.filter(e => e.hp > e.max * .7 && !e.hasEgg && !e.meet && this.people[e.who]!.night !== now && dist(e, own) < 40 && ["idle", "gather", "fish", "return", "hide"].includes(e.order) && !this.threat(e, 12)), men = free.filter(e => !e.girl).sort(by);
    for (const a of free.filter(e => e.girl).sort(by)) { const b = men.find(m => fits(a, m)); if (!b) continue; this.people[a.who]!.night = this.people[b.who]!.night = now; return this.pair(a, b, "family", tents.sort((p, q) => dist(p, a) - dist(q, a))[0]!); }
    if (this.joined === now || all.some(a => a.girl && all.some(b => !b.girl && fits(a, b)))) return; this.joined = now; this.pay(PLAYER, COST.child!); this.birth(PLAYER, tents[0]!.x, tents[0]!.z + RADIUS.hut + .5); // nobody here can have children: someone from another tribe joins, so the tribe can go on
  }
  /** What someone was doing, so they can go on with it later. */
  private job(e: Ent) { return ["gather", "build", "guard", "ride"].includes(e.order) ? e.target : e.order === "return" ? e.home || e.back : ["plant", "family", "breed", "hide"].includes(e.order) || e.meet ? e.back : 0; }
  /** The closest one that is attacking or stealing. */
  private threat(e: { x: number; z: number; team: number }, far: number) { return this.nearest(e, far, o => o.team !== e.team && isUnit(o) && !o.on && (o.order === "attack" || o.order === "steal")); }
  /** The closest tent with room. */
  private bed(e: Ent) { return this.list(h => h.kind === "hut" && h.team === e.team && h.progress >= 1 && this.list(p => p !== e && p.order === "hide" && p.target === h.id).length < K.perTent).sort((a, b) => dist(a, e) - dist(b, e))[0]; }
  /** People who do not fight stop what they do and run home. Some orders are worth the risk: stealing an egg, taming, or fighting because you said so. */
  private flee(e: Ent) { if (e.team !== PLAYER || !isPerson(e) || spears(e) || e.on || e.hasEgg || (e.kind === "scout" && e.hunts) || ["hide", "steal", "tame", "attack", "explore"].includes(e.order)) return; const back = this.job(e); this.order(e, "hide"); e.back = back; }
  /** It is safe again: back to work, but not next to a nest. */
  private calm(e: Ent) { if (e.meet) { const back = e.back; this.idle(e); e.back = back; return; } const b = this.get(e.back); if (b && !this.quiet(b.x, b.z, K.guardSight + 2)) e.back = 0; this.resume(e); }
  /** In a raid, everyone except hunters and guards hides, unless you give them an order. */
  private hides(e: Ent) { return this.#alarm && e.team === PLAYER && !spears(e) && !(e.brave && e.brave > this.t); }
  /** From the horn until the raiders are gone: into the tents, or to the fire if they are full. A scout far away is safer there. */
  private alarm() { this.#alarm = this.raided; const own = this.fire(PLAYER); if (!own || !this.#alarm) return; for (const e of this.list(e => e.team === PLAYER && isPerson(e) && !e.on && !e.hasEgg && this.hides(e) && ["idle", "gather", "fish", "return", "build", "plant", "family", "move", "explore"].includes(e.order) && (e.order !== "explore" || dist(e, own) < 45))) { const back = this.job(e); this.order(e, "hide"); e.back = back; } }
  private jumps(e: Ent) { return e.kind === "dino" && !!DINO[e.species].pounces; }
  /** Is it raining or snowing hard enough to go inside? */
  private wet(e: Ent) { return !e.meet && this.sky !== "sun" && this.rain + this.snow > .35 && !(e.brave && e.brave > this.t); }
  /** Gatherers, farmers, fishers and children rest at night, unless you give them an order that night. */
  private tired(e: Ent) { return !e.meet && ["gatherer", "farmer", "fisher", "child"].includes(e.kind) && this.night > .5 && !(e.brave && e.brave > this.t); }
  /** Rain or snow: whoever has a place in a tent goes inside. Hunters only if they have nothing to do. */
  private shelter() { const own = this.fire(PLAYER); if (own && this.night > .5) for (const e of this.list(e => e.team === PLAYER && isPerson(e) && !e.on && !e.hasEgg && ["idle", "gather", "fish", "plant", "build"].includes(e.order) && this.tired(e))) { const back = this.job(e); this.order(e, "hide"); e.back = back; const now = Math.floor(this.t / K.dayLength + .12); if (this.slept !== now) { this.slept = now; this.events.push({ t: "msg", x: own.x, z: own.z, text: "Night falls. Gatherers, farmers and fishers rest until morning, unless you give them work" }); } }
    if (own && this.sky !== "sun") for (const e of this.list(e => e.team === PLAYER && isPerson(e) && e.kind !== "guard" && !e.on && !e.hasEgg && (e.order === "idle" || e.order === "fish" || (e.order === "gather" && e.kind !== "hunter")) && dist(e, own) < 45)) if (this.wet(e) && this.bed(e)) { const back = this.job(e); this.order(e, "hide"); e.back = back; } }
  /** Everyone near a fight looks up. */
  private watch() { for (const e of this.list(e => e.team === PLAYER && isPerson(e) && !spears(e) && !e.on && ["idle", "gather", "fish", "return", "build", "plant", "family"].includes(e.order))) if (this.threat(e, K.seesDanger)) this.flee(e); }
  /** In a tent nobody can hurt them. */
  private indoors(e: Ent, tent: Ent) {
    e.moving = false; e.x = tent.x; e.z = tent.z; const foe = this.threat(e, 12); if (foe && spears(e)) { this.idle(e); return this.order(e, "attack", foe.id, e.x, e.z, true); } e.work = foe || this.wet(e) || this.tired(e) || this.hides(e) ? 0 : e.work + TICK; if (e.work > 6 || (e.brave ?? 0) > this.t && !foe) this.calm(e);
  }
  /** A scout walks to the edge of the dark, looks around, and goes on. Most places are empty. After one find, or many empty places, it is time to go home. */
  private explorer(e: Ent, own?: Ent) {
    if (!own) return this.idle(e); if (e.work > 0) { e.moving = false; e.work += TICK; if (e.work < K.searchTime) return; e.work = 0; e.auto = false; if ((e.kind !== "dino" && this.find(e)) || ++e.back >= K.scoutStops) return this.order(e, "return", own.id); }
    if (e.path.length) return this.walk(e); if (e.auto) { e.work = TICK; return; } // it got there
    let tries = 0; for (let k = 0; k < 120 && tries < 14; k++) { const a = this.rr(0, 6.28), d = this.rr(6 + k * .6, 14 + k * 1.6), x = e.x + Math.cos(a) * d, z = e.z + Math.sin(a) * d; if (!this.free(x, z) || this.knows({ x, z }) || !this.quiet(x, z, 10) || this.earth.sites(x, z, 13).some(s => s.kind !== "home") || this.rivals().some(t => dist(t, { x, z }) < 14)) continue; tries++; const p = this.route(e, x, z, .5); if (p.length) { e.path = p; e.auto = true; return; } }
    if (e.back) return this.order(e, "return", own.id); e.hunts = false; if (e.team === PLAYER) this.events.push({ t: "msg", x: e.x, z: e.z, text: `${e.kind === "dino" ? "Your Pteranodon" : this.people[e.who]?.name} found no more dark land to explore here` }); this.order(e, "return", own.id);
  }
  /** What a scout finds: food, wood, stone, seeds, hides, bones or even an egg. */
  private find(e: Ent) {
    if (this.rand() > K.findChance) return false; const r = this.rand(), n = 5 + (this.rand() * 3 | 0) * 5, name = this.people[e.who]?.name ?? "Your scout"; let what = "";
    if (r < .45) { e.carry = r < .15 ? "food" : r < .3 ? "wood" : "stone"; e.amount = n; what = `${n} ${e.carry}`; } else if (r < .62) { e.pack = { hide: 0, bone: 0, tree: 1 }; what = "a tree seed"; } else if (r < .77) { e.pack = { hide: 0, bone: 0, berry: 1 }; what = "a berry seed"; } else if (r < .87) { e.pack = { hide: 1, bone: 0 }; what = "a hide"; } else if (r < .97) { e.pack = { hide: 0, bone: 1 }; what = "a bone"; }
    else { const s = (["raptor", ...BRED] as const)[this.rand() * (BRED.length + 1) | 0]!; e.held = { left: 0, species: s }; e.hasEgg = true; what = `a lost ${DINO[s].name} egg`; }
    if (e.team === PLAYER) this.events.push({ t: "msg", x: e.x, z: e.z, text: `${name} found ${what}` }); return true;
  }
  /** On a saddle or a tower: goes along, and throws spears at whatever comes near. */
  private perch(e: Ent) {
    const m = this.get(e.on); if (!m || m.team !== e.team) return this.idle(e); if (m.kind === "hut") return this.indoors(e, m); const guard = e.order === "guard"; e.moving = m.moving && !guard; e.x = m.x + (guard ? this.crew(m)[0] === e ? -.42 : .42 : 0); e.z = m.z; if (!guard && e.wind <= 0) e.dir = m.dir;
    const reach = K.hunterRange + (guard ? K.towerRange : .4), aim = this.get(m.target), ok = (o: Ent) => this.foe(e, o) && dist(e, o) < reach + radius(o); const t = !guard && m.order === "attack" && aim && ok(aim) ? aim : this.nearest(e, reach + 1.5, o => ok(o) && isUnit(o) && (o.team !== WILD || o.order === "attack"));
    if (e.wind > 0) { e.wind -= TICK; if (e.wind > 0) return; e.wind = 0; e.cool = K.attackEvery - K.windUp; if (t) { this.events.push({ t: "throw", x: e.x, z: e.z, x2: t.x, z2: t.z, h: guard ? 4.1 : 2.6 }); this.hurt(t, this.power(e), e); } return; }
    if (t) { e.dir = Math.atan2(t.z - e.z, t.x - e.x); if (e.cool <= 0) e.wind = K.windUp; }
  }
  /** How hard a person hits, with what the tribe has made. */
  private power(e: Ent) { return this.skill(e) * (spears(e) ? K.hunterDamage * (this.made[e.team]?.spears ? 1.3 : 1) : K.gathererDamage) * (e.team === PLAYER && this.trophies.includes("rex") ? 1.1 : 1); }
  private fight(e: Ent, t: Ent) {
    const reach = radius(t) + (e.kind === "dino" ? DINO[e.species].long : 0) + (spears(e) ? K.hunterRange : K.meleeRange) - (spears(e) ? .4 : 0);
    if (e.wind > 0) { // the hit lands at the end of the wind-up, when the picture shows it
      e.moving = false; e.dir = Math.atan2(t.z - e.z, t.x - e.x); e.wind -= TICK; if (e.wind > 0) return; e.wind = 0; e.cool = K.attackEvery - K.windUp;
      const rush = e.rush ? 2.5 : 1; e.rush = undefined; if (dist(e, t) > reach + 1.2) return; const D = DINO[e.species], beast = e.kind === "dino", d = rush * (beast ? D.power * (e.team === WILD ? K.wildPower : 1) * e.genes.size * (D.winter ? 1 + .25 * this.snow : 1) * (e.team === PLAYER && this.trophies.includes("rex") ? 1.1 : 1) : this.power(e)) * (isWall(t) ? beast ? D.wall : .4 : (t.kind === "hut" || t.kind === "tower") && beast && D.wall > 1 ? 2 : 1);
      if (spears(e)) this.events.push({ t: "throw", x: e.x, z: e.z, x2: t.x, z2: t.z }); this.hurt(t, d, e); if (beast && D.sweeps) for (const o of this.list(o => o !== t && isUnit(o) && !o.on && !flies(o) && this.foe(e, o) && dist(e, o) < reach + radius(o))) this.hurt(o, d / 2, e); if (beast && D.swims && t.hp > 0 && isUnit(t) && !flies(t) && radius(t) < 1.1) { if (t.stuck <= 0) this.events.push({ t: "hold", x: t.x, z: t.z, team: t.team, text: t.team === PLAYER ? `Titanoboa is holding ${this.people[t.who]?.name ?? `your ${DINO[t.species].name}`}! Attack it` : undefined }); t.stuck = 1.4; } // held until it dies or lets go
      if (t.spikes === 1 && !spears(e) && !flies(e)) this.hurt(e, K.spikeHurts); return; // whoever hits spikes up close gets hurt
    }
    if (!this.approach(e, t, reach)) { if (!isWall(t)) this.breakIn(e); } else if (e.cool <= 0) e.wind = K.windUp;
  }
  hurt(t: Ent, d: number, by?: Ent) {
    if (t.spikes === 1) d *= K.spikeShield; if (t.kind === "dino") d *= DINO[t.species].armor ?? 1; else if (isUnit(t)) d *= (t.kind === "guard" ? K.guardShield : 1) * (this.made[t.team]?.armor ? .75 : 1) * (t.on ? .6 : 1); if (t.team === PLAYER && isUnit(t) && this.trophies.includes("boa")) d *= .9; t.hp -= d; this.events.push({ t: "hit", x: t.x, z: t.z, team: t.team, kind: t.kind, by: by?.kind, species: by?.species });
    if (t.calmed) for (const o of this.list(o => !!o.calmed && dist(o, t) < K.calmReach)) o.calmed = undefined; // hurting one wakes them all
    if (by && t.kind === "dino" && t.team === WILD && by.team !== WILD) this.kin(t, (by.on && this.get(by.on)) || by); if (t.kind === "dino" && t.scared && t.scared > this.t && t.hp > 0) return;
    if (t.kind === "dino" && DINO[t.species].prey && t.hp > 0) { if (by) this.bolt(t, by); return; } if (by?.on) by = this.get(by.on) ?? by; // hit back at the dinosaur or the tower, not the one on top
    if (by && t.hp > 0 && !t.on && (spears(t) || t.kind === "dino") && this.foe(t, by) && (t.order === "idle" || (t.order === "attack" && !isUnit(this.get(t.target) ?? t)))) this.order(t, "attack", by.id, t.x, t.z, true);
    if (t.order === "explore" && t.hp > 0) { const f = this.fire(t.team); if (f) this.order(t, "return", f.id); } // a scout runs home when something bites
    if (t.hp > 0) { if (by) this.flee(t); return; } this.events.push({ t: "die", x: t.x, z: t.z, team: t.team, kind: t.kind, species: t.species, who: t.who }); this.dropEgg(t); if (t.kind === "dino" && t.team !== PLAYER) { const D = DINO[t.species], n = t.genes.size; this.add("carcass", WILD, t.x, t.z, { progress: 0, species: t.species, genes: t.genes, dir: t.dir, left: D.meat * n, hp: D.meat * n, max: D.meat * n, pack: { hide: D.hide, bone: D.bone, trophy: D.boss && t.team === WILD ? t.species : undefined } }); } else if (t.pack) this.add("carcass", WILD, t.x, t.z, { progress: 0, species: "dryo", dir: t.dir, left: 5, hp: 5, max: 40, pack: t.pack }); const p = this.people[t.who]; if (p) p.died = this.t;
    if (t.kind === "shaman" && t.team === PLAYER) this.events.push({ t: "msg", x: t.x, z: t.z, text: `${this.people[t.who]?.name}, your shaman, has died. One day another child may be chosen` });
    if (isPerson(t) && t.team === PLAYER && this.folk(PLAYER) < 2) { this.over = "lose"; this.why = "people"; } // it takes two to go on
    if (rival(t) && (t.kind === "fire" || (t.kind === "gatherer" && !this.list(e => e.team === t.team && e.kind === "gatherer" && e.hp > 0).length))) { this.leave(t.team, by?.team === PLAYER, t.kind === "fire"); if (t.kind === "fire") return; }
    if (t.kind === "fire") this.over = "lose";
    if (t.kind === "hut" && by && by.team !== WILD) { this.res[by.team]!.food += 40; this.res[by.team]!.wood += 30; if (by.team === PLAYER) this.events.push({ t: "msg", x: t.x, z: t.z, text: "Tent raided: +40 food, +30 wood" }); }
    this.remove(t);
  }
  private dropEgg(e: Ent) { if (!e.hasEgg) return; e.hasEgg = false; this.add("egg", WILD, e.x, e.z, { held: e.held }); }
  private wild(e: Ent) {
    if (DINO[e.species].prey) return this.graze(e);
    if (e.calmed) { if (e.calmed > this.t) { if (e.order !== "idle") this.idle(e); e.wind = 0; e.moving = false; return; } e.calmed = undefined; }
    if (e.scared) { if (e.scared > this.t) { this.walk(e); return; } e.scared = undefined; const n = this.get(e.home) ?? e.den; return n ? this.order(e, "move", 0, n.x + this.rr(-1.8, 1.8), n.z + 1.6) : this.idle(e); }
    if (e.roams && (e.order === "attack" || !this.leaves(e))) return this.roam(e); if (this.leaves(e)) { // the snow is melting, or the night is over: they go home
      if (!e.back) { e.back = this.t + 22; e.wind = 0; const f = this.fire(PLAYER) ?? e.den!, d = dist(e, f) || 1; e.path = this.route(e, e.x + (e.x - f.x) / d * 40, e.z + (e.z - f.z) / d * 40, 3); } this.walk(e); if (!e.path.length || this.t > e.back) this.remove(e); return;
    }
    const roam = swims(e) ? this.rain : 0, n: { x: number; z: number } | undefined = this.get(e.home) ?? e.den, safe = (o: { x: number; z: number }) => Object.values(this.hearths).some(id => { const f = this.ents.get(id); return f && dist(o, f) < this.light(); });
    if (e.order === "attack") { // chases a thief furthest, but fears the firelight
      const t = this.get(e.target); if (!t || !this.foe(e, t) || safe(t) || (n && dist(e, n) > K.guardChase * (t.hasEgg ? 1.6 : 1 + .4 * roam))) { e.wind = 0; return n ? this.order(e, "move", 0, n.x + this.rr(-1.8, 1.8), n.z + 1.6) : this.idle(e); } if (this.jumps(e) && !e.rush && dist(e, t) > 3 && this.t - (e.rushed ?? -99) > 8) { e.rush = true; e.rushed = this.t; } return this.fight(e, t);
    }
    const thief = n && this.nearest(e, 14, o => o.team !== WILD && o.hasEgg && !safe(o) && this.foe(e, o)); const t = thief ?? (n && this.nearest(n, DINO[e.species].boss ? 9 + 5 * roam : e.den ? 9 : K.guardSight, o => o.team !== WILD && grown(o) && this.foe(e, o)));
    if (t) return this.order(e, "attack", t.id); if (e.order === "move") { this.walk(e); if (!e.path.length) this.idle(e); return; }
    e.moving = false; if (!n || this.rand() > TICK * .2) return; const pair = e.home && !DINO[e.species].boss ? this.list(o => o.kind === "dino" && o.team === WILD && o.home === e.home) : [], out = pair.length > 1 && !pair.some(o => o.id < e.id) && this.rand() < .5 && pair.every(o => o === e || dist(o, n) < 3.5) ? 2.4 : 1; // when there are two parents, one goes out to eat while the other stays with the eggs
    this.order(e, "move", 0, n.x + this.rr(-2.6, 2.6) * out, n.z + this.rr(-2.4, 2.6) * out);
  }
  private baby(e: Ent, own?: Ent) {
    if (e.team === WILD) { const f = this.get(e.home); if (e.age > K.babyStays) { this.events.push({ t: "msg", x: e.x, z: e.z, text: "A wild baby ran away" }); return this.remove(e); } if (f && !e.path.length && this.rand() < TICK * .5) e.path = this.route(e, f.x + this.rr(-4, 4), f.z + this.rr(-4, 4), .5); this.walk(e); return; }
    const p = this.nearest(e, 99, o => o.kind === "pen" && o.team === e.team && o.progress >= 1) ?? own; if (p && dist(e, p) > RADIUS[p.kind] + 1.6) this.approach(e, p, RADIUS[p.kind] + 1.4); else e.moving = false;
    if (e.age > K.growTime) { this.events.push({ t: "grow", x: e.x, z: e.z, team: e.team, kind: "dino", species: e.species }); this.remove(e); const hp = DINO[e.species].hp * e.genes.size; this.add("dino", e.team, e.x, e.z, { dir: e.dir, species: e.species, genes: e.genes, hp, max: hp }); }
  }
  private resume(e: Ent) { e.mate = 0; const b = this.get(e.back); if (b && spears(e) && b.team === e.team && ((b.kind === "tower" && b.progress >= 1) || (b.kind === "dino" && !b.rider))) this.order(e, b.kind === "tower" ? "guard" : "ride", b.id); else if (e.kind === "scout" && e.hunts) { e.back = 0; this.order(e, "explore"); } else if (e.kind === "fisher" && e.hunts && e.bank) this.order(e, "fish"); else if (b && isBuilding(b) && unfinished(b) && b.team === e.team && isPerson(e) && builds(e, b.kind)) this.order(e, "build", b.id); else if (b && GIVES[b.kind] && gives(e, GIVES[b.kind])) this.order(e, "gather", b.id); else this.idle(e); }
  /** Girl or boy is a coin toss, but never more than three of the same in a row. */
  birth(team: number, x: number, z: number, from: number[] = []) {
    const gen = from.length ? 1 + Math.max(...from.map(i => this.people[i]?.gen ?? 0)) : Math.max(1, ...this.list(e => e.team === team && e.who >= 0).map(e => this.people[e.who]!.gen)); // someone who joins is as old as the youngest
    let girl = this.rand() < .5; const run = this.luck[team]!; if (run >= 3) girl = false; if (run <= -3) girl = true; this.luck[team] = girl ? Math.max(1, run + 1) : Math.min(-1, run - 1);
    const own = team === PLAYER, who = own ? this.join(girl, from[0], from[1], undefined, gen) : -1, name = this.people[who]?.name; this.add("child", team, x, z, { girl, who }); this.events.push({ t: "born", x, z, team, kind: "child", text: !own ? undefined : from.length ? `A ${girl ? "girl" : "boy"} was born: ${name}` : `${name}, a ${girl ? "girl" : "boy"} from another tribe, joined you` });
  }
  private lay(pen: Ent, a: Ent, b: Ent) { // the young one lands between its parents, a little better or worse
    const mix = (k: keyof Genes, wide: number, lo: number, hi: number, up = 0) => Math.max(lo, Math.min(hi, (a.genes[k] + b.genes[k]) / 2 + up + this.rr(-wide, wide)));
    const genes = { size: mix("size", .08, .8, 1.35, .02), quick: mix("quick", .08, .8, 1.35, .02), tint: mix("tint", .4, -1, 1) }; if (DINO[a.species].young) { const x = pen.x, z = pen.z + RADIUS.pen + .6; this.add("baby", pen.team, x, z, { home: pen.id, species: a.species, genes }); this.events.push({ t: "hatch", x, z, team: pen.team, kind: "pen", species: a.species }); return; } pen.eggs.push({ left: K.hatchTime, species: a.species, genes }); this.events.push({ t: "save", x: pen.x, z: pen.z, team: pen.team, text: pen.team === PLAYER ? `Your ${DINO[a.species].name} pair laid an egg` : undefined });
  }
  /** Now and then a child grows up as a shaman, if the tribe has none. Each time it does not happen, the next child has a slightly better chance. */
  private chosen() { if (this.shaman()) return false; if (this.rand() >= Math.min(K.shamanMax, K.shamanChance + this.hope * K.shamanGrows)) { this.hope++; return false; } this.hope = 0; return true; }
  private child(e: Ent, own?: Ent) {
    if (e.age > K.childGrow) { const n = (k: Job) => this.list(q => q.team === e.team && q.kind === k).length, less = n("gatherer") - n("hunter"); let kind: Job = less < 0 || (!less && this.rand() < .5) ? "gatherer" : "hunter"; /* they start with the job that has fewer people */ if (e.team === PLAYER && this.chosen()) kind = "shaman"; this.events.push({ t: "grow", x: e.x, z: e.z, team: e.team, kind, who: e.who }); const p = this.people[e.who]; if (p) { p.grown = true; p.job = kind; const from = (i: number) => this.people[i]?.skill ?? 0, s = this.shaman(), taught = e.team === PLAYER && s && own && dist(s, own) < 24 ? K.teaches : 0, n = Math.min(K.skillMax, (from(p.mum) + from(p.dad)) / 4 + taught); if (n >= .01) p.skill = +n.toFixed(2); } this.remove(e); this.add(kind, e.team, e.x, e.z, { dir: e.dir, who: e.who, girl: e.girl }); return; }
    const tent = (this.wet(e) || this.tired(e) || this.hides(e) || this.threat(e, 8)) && this.bed(e); if (tent) { e.order = "hide"; e.target = tent.id; if (this.approach(e, tent, RADIUS.hut + 1.4)) { e.on = tent.id; e.work = 0; } return; } e.order = "idle";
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
  // ---- the other tribes
  /** Offline, a beaten tribe gives up everything. Online raids between players should only take a part. */
  private loot(team: number) { const l = this.res[team]!, r = this.res[PLAYER]!; r.food += l.food; r.wood += l.wood; r.stone += l.stone; const b = this.bag[team]!; this.bag[PLAYER]!.tree += b.tree; this.bag[PLAYER]!.berry += b.berry; this.purse(team); return l; }
  /** Without a fire or gatherers they cannot live here: everything they built goes, and they walk away. */
  private leave(team: number, raided: boolean, fire: boolean) {
    const t = this.tribeOf({ team }); if (!t || t.gone) return; t.gone = true; const f = this.fire(team), home = this.fire(PLAYER); this.events.push({ t: "msg", x: f?.x ?? 0, z: f?.z ?? 0, text: fire ? `The fire of the ${t.name} tribe is out. They are leaving` : `The ${t.name} tribe lost its last gatherer and is leaving` });
    if (raided) { this.beaten++; const l = this.loot(team), eggs = this.list(e => e.team === team && isBuilding(e)).flatMap(e => e.eggs), n = eggs.length; eggs.forEach((g, i) => home?.eggs.push({ ...g, left: K.hatchTime + i * 12 })); this.events.push({ t: "beat", x: 0, z: 0, text: `You took everything: ${Math.floor(l.food)} food, ${Math.floor(l.wood)} wood, ${Math.floor(l.stone)} stone${n ? `, ${n} egg${n > 1 ? "s" : ""}` : ""}` }); }
    const from = home ?? { x: HOME, z: HOME }; for (const e of this.list(e => e.team === team)) { if (isBuilding(e)) { this.events.push({ t: "die", x: e.x, z: e.z, team, kind: e.kind }); this.remove(e); } }
    for (const e of this.list(e => e.team === team && e.hp > 0)) { const d = dist(e, from) || 1; this.order(e, "move", 0, e.x + (e.x - from.x) / d * 45, e.z + (e.z - from.z) / d * 45); e.back = e.age + 25; }
  }
  /** Little by little they put up a wall that faces you, with a gate in the middle. */
  private palisade(team: number, f: Ent, mine: Ent) {
    if (this.t < 150) return; const a0 = Math.atan2(mine.z - f.z, mine.x - f.x), gatherers = this.list(e => e.team === team && e.kind === "gatherer" && e.order === "idle"); if (!gatherers.length) return; let first: Ent | undefined, n = 0;
    for (let i = 0; i < 26 && n < 3; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .095, x = Math.floor(f.x + Math.cos(a) * 10.5) + .5, z = Math.floor(f.z + Math.sin(a) * 10.5) + .5; if (Math.hypot(x - f.x, z - f.z) < 9 || !this.canBuild("wall", x, z)) continue; const gate = i === 0 && this.canBuild("gate", x, z, Math.abs(Math.cos(a0)) > .7, team); const w = this.add(gate ? "gate" : "wall", team, x, z, { progress: .01, turn: Math.abs(Math.cos(a0)) > .7 }); w.hp = 10; first ??= w; n++; }
    if (first) this.order(gatherers[0]!, "build", first.id);
  }
  /** One tribe looks after itself. */
  private live(tribe: Tribe, mine: Ent) {
    const team = tribe.team, f = this.fire(team); if (!f) return;
    tribe.train -= TICK; if (tribe.train <= 0) { // they grow by having children too
      tribe.train = K.tribeTrain; this.palisade(team, f, mine); const own = this.list(e => e.team === team), gatherers = own.filter(e => e.kind === "gatherer"), tents = own.filter(e => e.kind === "hut"), home = tents.find(e => e.progress >= 1);
      if (this.pop(team) >= this.cap(team)) { const half = tents.find(e => e.progress < 1); if (half) gatherers[0] && this.order(gatherers[0], "build", half.id); else if (tents.length < 4 && gatherers.length) find: for (let r = 5; r < 12; r += .7) for (let a = 0; a < 6.3; a += .4) { const x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r; if (this.canBuild("hut", x, z)) { this.order(gatherers[0]!, "build", this.add("hut", team, x, z, { progress: .01 }).id); break find; } } }
      else if (this.t > 420 && !own.some(e => e.kind === "tower") && gatherers.length) { const a0 = Math.atan2(mine.z - f.z, mine.x - f.x); find: for (let r = 6; r < 9; r += .7) for (const da of [0, .3, -.3, .6, -.6, 1, -1]) { const x = f.x + Math.cos(a0 + da) * r, z = f.z + Math.sin(a0 + da) * r; if (this.canBuild("tower", x, z)) { this.order(gatherers[0]!, "build", this.add("tower", team, x, z, { progress: .01 }).id); break find; } } }
      else if (home && own.some(e => e.kind === "hunter") && this.pop(team) + this.herdOf(team) < Math.min(16, 4 + this.t / K.tribeGrow)) this.birth(team, home.x, home.z + RADIUS.hut + .5);
    }
    const hunters = this.list(e => e.team === team && e.kind === "hunter"), tower = this.list(e => e.team === team && e.kind === "tower")[0]; if (this.t > 1000) this.made[team]!.spears = true; if (this.t > 1500) this.made[team]!.armor = true; // they get better gear too
    if (tower && tower.progress >= 1 && hunters.length > 2 && !hunters.some(e => e.order === "guard")) { const g = hunters.find(e => e.order === "idle"); if (g) this.order(g, "guard", tower.id); }
    for (const e of this.ents.values()) if (e.team === team && e.order === "attack" && !e.auto && this.get(e.target)?.kind === "fire" && e.wind <= 0) { const u = this.nearest(e, 6, o => o.team === PLAYER && this.foe(e, o) && (grown(o) || (o.kind === "tower" && this.crew(o).length > 0))); if (u) this.order(e, "attack", u.id); }
    for (const e of this.ents.values()) if (e.team === team && e.order === "idle" && (e.kind === "hunter" || e.kind === "dino")) { if (dist(e, mine) < 20 && !e.hasEgg) this.order(e, "attack", mine.id); else if (dist(e, f) > 7 && this.free(f.x, f.z + 3.4)) this.order(e, "move", 0, f.x + this.rr(-3, 3), f.z + 3.4); }
  }
  /** Raids come from one tribe at a time, and you never know which. */
  private tribe() {
    const mine = this.fire(PLAYER); if (!mine) return; for (const t of this.tribes) if (!t.gone && !t.asleep) this.live(t, mine);
    const close = this.rivals().filter(t => dist(t, mine) < K.tribeNear); if (!close.length) { this.nextRaid = Math.max(this.nextRaid, 60); return; } let who = close.find(t => t.team === this.raider); if (!who) { who = close[this.rand() * close.length | 0]!; this.raider = who.team; } const f = this.fire(who.team)!, team = who.team;
    if (!this.warned && this.nextRaid < 40 && this.list(e => e.team === PLAYER && e.kind === "tower" && this.crew(e).length > 0).length && this.list(e => e.team === team && e.kind === "hunter").length) { this.warned = true; const a = Math.atan2(f.z - mine.z, f.x - mine.x), way = ["east", "south east", "south", "south west", "west", "north west", "north", "north east"][(Math.round(a / (Math.PI / 4)) + 8) % 8]!; this.events.push({ t: "msg", x: mine.x, z: mine.z, text: `Your lookout sees the ${who.name} tribe getting ready in the ${way}. About 40 seconds left` }); }
    if (!this.warned && this.nextRaid < 25 && this.list(e => e.team === PLAYER && e.kind === "dino" && e.species === "para").length) { this.warned = true; this.events.push({ t: "msg", x: mine.x, z: mine.z, text: "Your Parasaurolophus hears raiders. Get ready!" }); }
    if (!this.warned && this.nextRaid < K.guardWarns && this.night > .5) { const g = this.list(e => e.team === PLAYER && e.kind === "guard" && !e.on)[0]; if (g) { this.warned = true; this.events.push({ t: "msg", x: g.x, z: g.z, text: `${this.people[g.who]?.name ?? "Your guard"} hears raiders in the dark. Get ready!` }); } }
    if (!this.warned && this.nextRaid < K.senseRaid) { const s = this.shaman(); if (s) { this.warned = true; this.events.push({ t: "msg", x: s.x, z: s.z, text: `${this.people[s.who]?.name} dreams of raiders. They are close` }); } }
    this.nextRaid -= TICK;
    if (this.nextRaid <= 0) {
      this.nextRaid = K.raidEvery; this.warned = false; this.raider = 0; const h = this.list(e => e.team === team && (e.kind === "hunter" || e.kind === "dino") && e.order === "idle"), all = this.list(e => e.team === team && e.kind === "hunter"); if (all.length && all.every(e => h.includes(e))) h.splice(h.indexOf(all[0]!), 1); h.splice(1 + this.wave++); /* the first raid is a single raider */ if (!h.length) return; // one hunter always stays home
      this.events.push({ t: "raid", x: mine.x, z: mine.z, text: `Raiders of the ${who.name} tribe are coming! Your people hide in the tents` }); const loot = mine.eggs.length ? mine : this.list(e => e.team === PLAYER && e.kind === "pen" && e.eggs.length > 0)[0]; for (const e of h) e.raids = this.t; h.forEach((e, i) => this.order(e, i === 0 && e.kind === "hunter" && loot ? "steal" : "attack", loot && i === 0 && e.kind === "hunter" ? loot.id : mine.id));
    }
  }
}
