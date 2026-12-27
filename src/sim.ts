// The rules of the game. No graphics, no clock and no Math.random in here,
// so a server can run this same file later.
import { K, COST, type Cost } from "./constants.ts";

export const SIZE = 72, TICK = 1 / 20;
export type Res = "food" | "wood" | "stone";
export type Kind = "gatherer" | "hunter" | "raptor" | "baby" | "child" | "tree" | "berry" | "rock" | "fire" | "hut" | "pen" | "nest" | "egg";
export const PLAYER = 0, ENEMY = 1, WILD = 2;
type OrderType = "idle" | "move" | "gather" | "return" | "attack" | "steal" | "tame" | "build" | "family" | "breed";
/** What a raptor passes on: 1 is normal, and tint goes from ash (-1) to rust (1). */
export type Genes = { size: number; quick: number; tint: number };
export type Ent = {
  id: number; kind: Kind; team: number; x: number; z: number; hp: number; max: number; dir: number;
  order: OrderType; target: number; path: [number, number][]; repath: number; goalX: number; goalZ: number;
  carry: Res | null; amount: number; hasEgg: boolean; work: number;
  cool: number; wind: number; moving: boolean; age: number;
  eggs: number[]; mate: number; back: number; girl: boolean; genes: Genes; progress: number; left: number; home: number; variant: number; auto: boolean;
};
export type Event = { t: "hit" | "die" | "hatch" | "tame" | "grow" | "steal" | "save" | "raid" | "built" | "msg" | "throw" | "gain" | "born"; x: number; z: number; text?: string; team?: number; x2?: number; z2?: number; kind?: Kind; by?: Kind; res?: "food" | "wood" | "stone"; n?: number };
export type Command =
  | { t: "move"; ids: number[]; x: number; z: number }
  | { t: "act"; ids: number[]; target: number }
  | { t: "family" | "breed"; ids: number[] }
  | { t: "build"; kind: "hut" | "pen"; ids: number[]; x: number; z: number };

export const isUnit = (e: Ent) => e.kind === "gatherer" || e.kind === "hunter" || e.kind === "raptor" || e.kind === "baby" || e.kind === "child";
export const grown = (e: Ent) => isUnit(e) && e.kind !== "baby" && e.kind !== "child";
export const isBuilding = (e: Ent) => e.kind === "fire" || e.kind === "hut" || e.kind === "pen";
export const RADIUS: Record<Kind, number> = { gatherer: .4, hunter: .4, raptor: .7, baby: .3, child: .3, tree: .6, berry: .7, rock: .9, fire: 1.1, hut: 1.9, pen: 2.2, nest: .9, egg: .3 };
const GIVES: Partial<Record<Kind, Res>> = { tree: "wood", berry: "food", rock: "stone" };
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

export class Sim {
  t = 0; ents = new Map<number, Ent>(); events: Event[] = []; over: "" | "win" | "lose" = ""; why: "fire" | "gatherers" | "hunters" = "fire";
  grid = new Uint8Array(SIZE * SIZE); // 0 free, 1 water, 2 blocked
  res: Cost[] = [{ food: 80, wood: 60, stone: 0 }, { food: 200, wood: 150, stone: 60 }];
  seed: number; wave = 0; nextRaid = K.firstRaid; enemyTrain = 20; gone = false; private luck = [0, 0];
  stats = { hatched: 0, tamed: 0, stolen: 0, lostEggs: 0 };
  private next = 1; private rs: number;

  constructor(seed: number) {
    this.seed = seed; this.rs = (seed * 48271 + 11) % 2147483647 || 1;
    for (let tries = 0; tries < 30; tries++) { this.ents.clear(); this.grid.fill(0); this.next = 1; this.makeMap(); if (this.fair()) break; }
  }
  rand() { this.rs = (this.rs * 16807) % 2147483647; return this.rs / 2147483647; }
  private rr(a: number, b: number) { return a + this.rand() * (b - a); }
  get(id: number) { return this.ents.get(id); }
  list(f: (e: Ent) => boolean) { const o: Ent[] = []; for (const e of this.ents.values()) if (f(e)) o.push(e); return o; }
  fire(team: number) { for (const e of this.ents.values()) if (e.kind === "fire" && e.team === team) return e; }
  pop(team: number) { return this.list(e => e.team === team && (isUnit(e) || e.kind === "pen")).reduce((n, e) => n + (e.kind === "pen" ? e.eggs.length : (e.order === "family" || e.order === "breed") && e.id < e.mate ? 2 : 1), 0); } // children and eggs on the way count too
  cap(team: number) { return K.perTent * this.list(e => e.team === team && e.kind === "hut" && e.progress >= 1).length; }
  free(x: number, z: number) { const i = x | 0, j = z | 0; return x >= 1 && z >= 1 && x < SIZE - 1 && z < SIZE - 1 && this.grid[j * SIZE + i] === 0; }

  add(kind: Kind, team: number, x: number, z: number, more: Partial<Ent> = {}): Ent {
    const hp = ({ gatherer: K.gathererHp, hunter: K.hunterHp, raptor: K.raptorHp, baby: 30, child: 30, fire: 420, hut: 200, pen: 160 } as Record<string, number>)[kind] ?? 1;
    const e: Ent = { id: this.next++, kind, team, x, z, hp, max: hp, dir: this.rand() * 6.28, order: "idle", target: 0, path: [], repath: 0, goalX: x, goalZ: z, carry: null, amount: 0, hasEgg: false, work: 0, cool: 0, wind: 0, moving: false, age: 0, eggs: [], mate: 0, back: 0, girl: false, genes: { size: 1, quick: 1, tint: 0 }, progress: 1, left: kind === "tree" ? 60 : kind === "berry" ? 120 : kind === "rock" ? 160 : 0, home: 0, variant: this.rand() * 1000 | 0, auto: false, ...more };
    this.ents.set(e.id, e); this.block(e, true); return e;
  }
  private block(e: Ent, on: boolean) {
    const r = ({ tree: 0, berry: 0, rock: 1, fire: 1, hut: 1.6, pen: 1.9 } as Record<string, number>)[e.kind]; if (r === undefined) return;
    for (let j = Math.floor(e.z - r); j <= Math.floor(e.z + r); j++) for (let i = Math.floor(e.x - r); i <= Math.floor(e.x + r); i++)
      if (i >= 0 && j >= 0 && i < SIZE && j < SIZE && Math.hypot(i + .5 - e.x, j + .5 - e.z) <= r + .45 && this.grid[j * SIZE + i] !== 1) this.grid[j * SIZE + i] = on ? 2 : 0;
  }
  private remove(e: Ent) { this.block(e, false); this.ents.delete(e.id); }

  // ---- map: one half is made up, the other half is the same thing turned around, so it is always fair
  private makeMap() {
    const S = SIZE, r = () => this.rand(), ph = r() * 6, amp = this.rr(1.5, 3.5), fords = [this.rr(.12, .2), .5, 0]; fords[2] = 1 - fords[0]!;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const u = (i + j) / (2 * S), a = (i - j) / Math.SQRT2, side = u < .5 ? 1 : -1, w = side * Math.sin(Math.min(u, 1 - u) * 14 + ph) * amp * Math.min(1, Math.abs(u - .5) * 6);
      if (Math.abs(a - w) < 1.7 && !fords.some(f => Math.abs(u - f) < .035)) this.grid[j * S + i] = 1;
    }
    const both = (kind: Kind, x: number, z: number, more: () => Partial<Ent> = () => ({})) => { if (!this.free(x, z) || !this.free(S - x, S - z)) return false; this.add(kind, WILD, x, z, more()); this.add(kind, WILD, S - x, S - z, more()); return true; };
    const bx = 14.5, bz = S - 14.5;
    this.add("fire", PLAYER, bx, bz); this.add("fire", ENEMY, S - bx, S - bz);
    const a0 = r() * 6.28;
    const tx = Math.cos(a0 + 4.95) * 5.6, tz = Math.sin(a0 + 4.95) * 5.6; this.add("hut", PLAYER, bx + tx, bz + tz); this.add("hut", ENEMY, S - bx - tx, S - bz - tz);
    for (let i = 0; i < 4; i++) both("berry", bx + Math.cos(a0 + i * .28) * 6.5, bz + Math.sin(a0 + i * .28) * 6.5);
    for (let i = 0; i < 3; i++) both("rock", bx + Math.cos(a0 + 2.3 + i * .32) * 8, bz + Math.sin(a0 + 2.3 + i * .32) * 8);
    // nests: a close one with one guard, a far one with two
    const nests: [number, number][] = [];
    const nest = (guards: number, eggs: number, dmin: number, dmax: number) => {
      for (let k = 0; k < 200; k++) {
        const x = this.rr(5, S - 5), z = this.rr(5, S - 5), d = Math.hypot(x - bx, z - bz); if (d < dmin || d > dmax || x - z > -5) continue;
        if (nests.some(n => Math.hypot(n[0] - x, n[1] - z) < 13) || !this.free(x, z)) continue;
        nests.push([x, z]);
        for (const [X, Z] of [[x, z], [S - x, S - z]] as const) { const n = this.add("nest", WILD, X, Z, { eggs: Array(eggs).fill(0) }); for (let g = 0; g < guards; g++) this.add("raptor", WILD, X + (g ? 1.6 : -1.6), Z + .8, { home: n.id }); }
        return;
      }
    };
    nest(1, 2, 15, 21); nest(2, 3, 24, 38);
    const clear = (x: number, z: number, q = 1) => Math.hypot(x - bx, z - bz) > 9.5 * q && Math.hypot(x - S + bx, z - S + bz) > 9.5 * q && !nests.some(n => Math.hypot(n[0] - x, n[1] - z) < 4 || Math.hypot(S - n[0] - x, S - n[1] - z) < 4);
    const grove = (x: number, z: number, n: number, sp: number) => { for (let i = 0; i < n; i++) { const X = Math.floor(x + this.rr(-sp, sp)) + .5, Z = Math.floor(z + this.rr(-sp, sp)) + .5; if (clear(X, Z, .8)) both("tree", X, Z); } };
    grove(bx + Math.cos(a0 + 4) * 11, bz + Math.sin(a0 + 4) * 11, 16, 3);
    for (let i = 0; i < 17; i++) { const x = this.rr(3, S - 3), z = this.rr(3, S - 3); if (x - z < 0 && clear(x, z)) grove(x, z, this.rr(6, 15) | 0, 3.2); }
    for (let i = 0; i < 5; i++) { const x = this.rr(4, S - 4), z = this.rr(4, S - 4); if (x - z < -4 && clear(x, z)) { both("berry", x, z); both("berry", x + 1.6, z + .5); } const X = this.rr(4, S - 4), Z = this.rr(4, S - 4); if (X - Z < -4 && clear(X, Z)) both("rock", X, Z); }
    const ex = S - bx, ez = S - bz; // each tribe starts with one gatherer and one hunter
    this.add("gatherer", PLAYER, bx - 1.2, bz + 2.6, { dir: 1.2 }); this.add("hunter", PLAYER, bx + 1.2, bz + 2.6, { dir: 1.9 });
    this.add("gatherer", ENEMY, ex - 1.2, ez + 2.6); this.add("hunter", ENEMY, ex + 1.2, ez + 2.6);
    this.fire(ENEMY)!.eggs = [K.tribeEgg, 1e6, 1e6]; // the tribe hatches one egg and hoards two you can take
  }
  private fair() {
    const f = this.fire(PLAYER)!, seen = new Uint8Array(SIZE * SIZE), q = [Math.floor(f.z + 2.5) * SIZE + Math.floor(f.x)]; seen[q[0]!] = 1;
    for (let h = 0; h < q.length; h++) { const c = q[h]!, i = c % SIZE, j = (c / SIZE) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const x = i + a, z = j + b, n = z * SIZE + x; if (x > 0 && z > 0 && x < SIZE - 1 && z < SIZE - 1 && !seen[n] && !this.grid[n]) { seen[n] = 1; q.push(n); } } }
    const near = (e: Ent, r: number) => { for (let a = 0; a < 6.28; a += .4) { const x = (e.x + Math.cos(a) * r) | 0, z = (e.z + Math.sin(a) * r) | 0; if (seen[z * SIZE + x]) return true; } return false; };
    return near(this.fire(ENEMY)!, 2.6) && this.list(e => e.kind === "nest").length === 4 && this.list(e => e.kind === "nest").every(e => near(e, 1.2));
  }

  // ---- finding a way (A*)
  findPath(sx: number, sz: number, gx: number, gz: number, reach: number): [number, number][] {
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
        if (this.grid[m] || (a && b && (this.grid[j * S + x] || this.grid[z * S + i]))) continue;
        const c = g[n]! + (a && b ? 1.414 : 1); if (c < g[m]!) { g[m] = c; from[m] = n; push(c + h(m), m); }
      }
    }
    const p: [number, number][] = []; for (let n = best; n !== s && n >= 0; n = from[n]!) p.push([n % S + .5, ((n / S) | 0) + .5]);
    p.reverse(); if (reach < .6 && bh < .6 && this.free(gx, gz)) p.push([gx, gz]); return this.smooth(sx, sz, p);
  }
  private clearLine(x: number, z: number, X: number, Z: number) { const d = Math.hypot(X - x, Z - z), n = Math.ceil(d * 4), px = -(Z - z) / (d || 1) * .3, pz = (X - x) / (d || 1) * .3; for (let i = 0; i <= n; i++) { const a = x + (X - x) * i / n, b = z + (Z - z) * i / n; if (!this.free(a + px, b + pz) || !this.free(a - px, b - pz)) return false; } return true; }
  private smooth(x: number, z: number, p: [number, number][]) { const o: [number, number][] = []; let i = 0; while (i < p.length) { let j = Math.min(p.length - 1, i + 12); while (j > i && !this.clearLine(x, z, p[j]![0], p[j]![1])) j--; o.push(p[j]!);[x, z] = p[j]!; i = j + 1; } return o; }

  // ---- commands: the only way a player can change the world
  cmd(team: number, c: Command): string {
    if (this.over) return ""; const mine = (ids: number[]) => ids.map(i => this.get(i)).filter((e): e is Ent => !!e && e.team === team && grown(e));
    if (c.t === "move") { const u = mine(c.ids), n = Math.ceil(Math.sqrt(u.length)); u.forEach((e, i) => { let x = c.x + (i % n - (n - 1) / 2) * 1.2, z = c.z + (((i / n) | 0) - (n - 1) / 2) * 1.2; if (!this.free(x, z)) { x = c.x; z = c.z; } this.order(e, "move", 0, x, z); }); return ""; }
    if (c.t === "act") {
      const t = this.get(c.target); if (!t) return ""; let why = "";
      for (const e of mine(c.ids)) {
        const hands = e.kind !== "raptor";
        if (GIVES[t.kind]) { if (e.kind === "gatherer") this.order(e, "gather", t.id); else this.order(e, "move", 0, t.x, t.z); }
        else if (t.kind === "egg" || (t.kind === "nest" && t.eggs.length) || (t.kind === "fire" && t.team !== team && t.eggs.length && e.kind === "gatherer")) { if (hands) this.order(e, "steal", t.id); else this.order(e, "move", 0, t.x, t.z); }
        else if (t.kind === "nest") why = "This nest is empty";
        else if (t.kind === "baby" && t.team === WILD) {
          if (!hands) continue;
          if (!this.list(p => p.team === team && p.kind === "pen" && p.progress >= 1).length) { why = "Build a pen first"; continue; }
          if (this.pop(team) >= this.cap(team)) { why = "Build a tent for more room"; continue; }
          if (this.res[team]!.food < K.tameFood) { why = `Taming needs ${K.tameFood} food`; continue; } this.order(e, "tame", t.id); return "";
        }
        else if (t.team === team) { if (isBuilding(t) && t.progress < 1 && e.kind === "gatherer") this.order(e, "build", t.id); else if (t.kind === "fire" && (e.carry || e.hasEgg)) this.order(e, "return", t.id); else this.order(e, "move", 0, t.x, t.z + RADIUS[t.kind] + 1); }
        else this.order(e, "attack", t.id);
      }
      return why;
    }
    if (c.t === "family" || c.t === "breed") {
      const family = c.t === "family", place = this.list(e => e.team === team && e.kind === (family ? "hut" : "pen") && e.progress >= 1 && !e.eggs.length && !this.list(u => u.order === "breed" && u.target === e.id).length), ready = (k: Kind) => this.list(e => e.team === team && e.kind === k && !e.hasEgg && !["family", "breed", "attack", "steal", "tame"].includes(e.order)).sort((a, b) => +c.ids.includes(b.id) - +c.ids.includes(a.id) || +(a.order !== "idle") - +(b.order !== "idle") || a.id - b.id);
      if (!place.length) return family ? "Build a tent first" : this.list(e => e.team === team && e.kind === "pen" && e.progress >= 1).length ? "The pen already has an egg" : "Build a pen first"; if (this.pop(team) >= this.cap(team)) return "Build a tent for more room";
      const r = ready("raptor"), a = family ? ready("gatherer")[0] : r[0], b = family ? ready("hunter")[0] : r[1]; if (!a || !b) return family ? "Everyone is busy. It takes a free gatherer and a free hunter" : "It takes two free raptors of your own";
      const cost = COST[family ? "child" : "egg"]!; if (this.res[team]!.food < cost.food) return "Not enough food"; const spot = place.sort((p, q) => dist(p, a) - dist(q, a))[0]!; // paid when it happens, so nothing is lost if they are interrupted
      for (const e of [a, b]) { e.back = e.order === "gather" ? e.target : e.order === "return" ? e.home || e.back : 0; this.order(e, c.t, spot.id); } a.mate = b.id; b.mate = a.id; return "";
    }
    if (c.t === "build") {
      const u = mine(c.ids).filter(e => e.kind === "gatherer"); if (!u.length) return "Select a gatherer first"; if (!this.canBuild(c.kind, c.x, c.z)) return "There is no room here";
      const no = this.pay(team, COST[c.kind]!); if (no) return no; const b = this.add(c.kind, team, c.x, c.z, { progress: 0 }); b.hp = 20; for (const e of u) this.order(e, "build", b.id); return "";
    }
    return "";
  }
  private pay(team: number, c: Cost) { const r = this.res[team]!; for (const k of ["food", "wood", "stone"] as const) if (r[k] < c[k]) return `Not enough ${k}`; r.food -= c.food; r.wood -= c.wood; r.stone -= c.stone; return ""; }
  canBuild(kind: "hut" | "pen", x: number, z: number) { const r = RADIUS[kind] + .3; for (let b = -r; b <= r; b += .5) for (let a = -r; a <= r; a += .5) if (Math.hypot(a, b) <= r && !this.free(x + a, z + b)) return false; return !this.list(e => (isBuilding(e) || e.kind === "nest") && dist(e, { x, z }) < r + RADIUS[e.kind] + .8).length; }
  order(e: Ent, order: OrderType, target = 0, x = e.x, z = e.z, auto = false) { e.order = order; e.target = target; e.path = []; e.repath = 0; e.work = 0; e.goalX = x; e.goalZ = z; e.auto = auto; if (order === "move") { e.path = this.findPath(e.x, e.z, x, z, .5); if (!e.path.length) e.order = "idle"; } }

  // ---- one step of time
  step() {
    if (this.over) return; this.t += TICK;
    for (const e of [...this.ents.values()]) { if (!this.ents.has(e.id)) continue; e.age += TICK; if (isUnit(e)) this.unit(e); else if (isBuilding(e)) this.building(e); else if (e.kind === "berry" && e.left < 120) e.left = Math.min(120, e.left + TICK * .25); }
    this.spread(); this.tribe();
  }
  private spread() {
    const u = this.list(isUnit);
    for (let i = 0; i < u.length; i++) for (let j = i + 1; j < u.length; j++) { const a = u[i]!, b = u[j]!, r = (RADIUS[a.kind] + RADIUS[b.kind]) * .85, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d >= r) continue; const p = (r - d) * .25, nx = d > .01 ? dx / d : Math.cos(a.id), nz = d > .01 ? dz / d : Math.sin(a.id); if (this.free(a.x - nx * p, a.z - nz * p)) { a.x -= nx * p; a.z -= nz * p; } if (this.free(b.x + nx * p, b.z + nz * p)) { b.x += nx * p; b.z += nz * p; } }
  }
  speed(e: Ent) { const s = e.kind === "raptor" ? K.raptorSpeed : e.kind === "hunter" ? K.hunterSpeed : e.kind === "baby" || e.kind === "child" ? K.babySpeed : K.gathererSpeed; return s * e.genes.quick * (e.hasEgg ? .85 : 1); }
  private walk(e: Ent) {
    e.moving = false; let left = this.speed(e) * TICK;
    while (left > 0 && e.path.length) { const [x, z] = e.path[0]!, dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz); if (d < .05) { e.path.shift(); continue; } e.dir = Math.atan2(dz, dx); const s = Math.min(left, d), X = e.x + dx / d * s, Z = e.z + dz / d * s; if (!this.free(X, Z) && this.free(e.x, e.z)) { e.path = []; e.repath = 0; break; } e.x = X; e.z = Z; left -= s; e.moving = true; }
  }
  /** Walk until within reach of the target. True once there. */
  private approach(e: Ent, t: Ent, reach: number) {
    if (dist(e, t) <= reach) { e.path = []; e.moving = false; e.dir = Math.atan2(t.z - e.z, t.x - e.x); return true; }
    e.repath -= TICK; if (e.repath <= 0 && (!e.path.length || Math.hypot(t.x - e.goalX, t.z - e.goalZ) > 1)) { e.path = this.findPath(e.x, e.z, t.x, t.z, Math.max(.3, reach - .5)); e.goalX = t.x; e.goalZ = t.z; e.repath = .5; }
    this.walk(e); return false;
  }
  private idle(e: Ent) { this.order(e, "idle"); }
  private nearest(e: Ent, max: number, f: (o: Ent) => boolean) { let b: Ent | undefined, d = max; for (const o of this.ents.values()) { if (o === e || !f(o)) continue; const q = dist(e, o); if (q < d) { d = q; b = o; } } return b; }
  private foe(a: Ent, b: Ent) { return b.team !== a.team && (isUnit(b) || (isBuilding(b) && b.team !== WILD)) && b.kind !== "baby" && b.kind !== "child"; }

  private unit(e: Ent) {
    e.cool = Math.max(0, e.cool - TICK); const own = this.fire(e.team);
    if (own && e.hp < e.max && dist(e, own) < K.fireLight) e.hp = Math.min(e.max, e.hp + TICK * 2.5);
    if (this.gone && e.team === ENEMY) { if (e.hasEgg) { e.hasEgg = false; this.add("egg", WILD, e.x, e.z); } this.walk(e); if (!e.path.length || e.age > e.back) this.remove(e); return; }
    if (e.kind === "baby") return this.baby(e, own); if (e.kind === "child") return this.child(e, own);
    if (e.team === WILD) return this.wild(e);
    const t = this.get(e.target);
    switch (e.order) {
      case "idle": {
        e.moving = false; if (e.hasEgg && own) return this.order(e, "return", own.id);
        if (e.kind !== "gatherer") { const f = this.nearest(e, 6.5, o => this.foe(e, o) && isUnit(o) && (o.team !== WILD || o.order === "attack")); if (f) this.order(e, "attack", f.id, e.x, e.z, true); } return;
      }
      case "move": this.walk(e); if (!e.path.length) this.idle(e); return;
      case "gather": {
        const k = t && GIVES[t.kind]; if (!t || !k) { const n = this.nearest(e, 13, o => GIVES[o.kind] === (e.carry ?? "wood") && o.left >= 1); if (n) this.order(e, "gather", n.id); else if (e.amount && own) this.order(e, "return", own.id); else this.idle(e); return; }
        if (e.carry !== k) { e.carry = k; e.amount = 0; }
        if (!this.approach(e, t, RADIUS[t.kind] + 1.15)) { if (!e.path.length && e.repath < .1) this.idle(e); return; } if (t.left < 1 && t.kind === "berry") { const n = this.nearest(e, 13, o => o.kind === "berry" && o.left >= 10); if (n && n !== t) this.order(e, "gather", n.id); return; }
        const q = Math.min(t.left, TICK * (k === "food" ? K.gatherFood : k === "wood" ? K.gatherWood : K.gatherStone)); e.work += TICK; e.amount += q; t.left -= q; if (t.left <= 0 && t.kind !== "berry") this.remove(t);
        if (e.amount >= K.carry && own) { const id = t.id; this.order(e, "return", own.id); e.home = id; } return;
      }
      case "return": {
        if (!own) return this.idle(e); if (!this.approach(e, own, 2.5)) return;
        if (e.hasEgg) { e.hasEgg = false; own.eggs.push(K.hatchTime); if (e.team === PLAYER) this.stats.stolen++; this.events.push({ t: "save", x: own.x, z: own.z, team: e.team, text: e.team === PLAYER ? "Egg safe by the fire" : undefined }); }
        if (e.carry) { this.res[e.team]![e.carry] += Math.round(e.amount); this.events.push({ t: "gain", x: own.x, z: own.z, team: e.team, res: e.carry, n: Math.round(e.amount) }); e.amount = 0; const back = e.home; e.home = 0; if (back && e.kind === "gatherer") { const c = e.carry; this.order(e, "gather", back); e.carry = c; return; } } return this.idle(e);
      }
      case "steal": {
        const has = t && (t.kind === "egg" || t.eggs.length); if (!t || !has || e.hasEgg) return this.idle(e);
        if (!this.approach(e, t, RADIUS[t.kind] + 1.0)) return; e.work += TICK; if (e.work < 1.2) return;
        if (t.kind === "egg") this.remove(t); else t.eggs.pop(); e.hasEgg = true; e.carry = null; e.amount = 0; this.events.push({ t: "steal", x: e.x, z: e.z, team: e.team });
        if (t.team === PLAYER) { this.stats.lostEggs++; this.events.push({ t: "msg", x: e.x, z: e.z, text: "They stole an egg! Catch the thief" }); } if (own) this.order(e, "return", own.id); return;
      }
      case "tame": {
        if (!t || t.team !== WILD || t.kind !== "baby") return this.idle(e); if (!this.approach(e, t, 1.3)) return; e.work += TICK; if (e.work < K.tameTime) return;
        if (this.res[e.team]!.food >= K.tameFood && this.pop(e.team) < this.cap(e.team)) { this.res[e.team]!.food -= K.tameFood; t.team = e.team; t.age = 0; if (e.team === PLAYER) this.stats.tamed++; this.events.push({ t: "tame", x: t.x, z: t.z, team: e.team }); } return this.idle(e);
      }
      case "build": {
        if (!t || t.progress >= 1) { const n = this.nearest(e, 12, o => o.team === e.team && isBuilding(o) && o.progress < 1); if (n) this.order(e, "build", n.id); else this.idle(e); return; }
        if (!this.approach(e, t, RADIUS[t.kind] + 1.3)) return; e.work += TICK; t.progress = Math.min(1, t.progress + TICK / 12); t.hp = Math.min(t.max, t.hp + t.max * TICK / 12); if (t.progress >= 1) this.events.push({ t: "built", x: t.x, z: t.z, team: t.team }); return;
      }
      case "family": case "breed": { // a pair meets at the tent or the pen, and both must stay until it is done
        const m = this.get(e.mate); if (!t || !m || m.mate !== e.id || m.order !== e.order || (e.order === "breed" && t.eggs.length)) return this.resume(e);
        if (!this.approach(e, t, RADIUS[t.kind] + 1.5) || e.id > m.id || dist(m, t) > RADIUS[t.kind] + 1.8) return; e.work += TICK; if (e.work < (e.order === "family" ? K.familyTime : K.breedTime)) return;
        const family = e.order === "family", ok = this.pop(e.team) <= this.cap(e.team) && !this.pay(e.team, COST[family ? "child" : "egg"]!); if (ok && family) this.birth(e.team, e.x, e.z); if (ok && !family) this.lay(t, e, m);
        this.resume(e); this.resume(m); return;
      }
      case "attack": {
        if (!t || !this.foe(e, t)) { e.wind = 0; return this.idle(e); }
        if (e.auto && dist(e, { x: e.goalX, z: e.goalZ }) > 14) return this.idle(e); this.fight(e, t); return;
      }
    }
  }
  private fight(e: Ent, t: Ent) {
    const reach = RADIUS[t.kind] + (e.kind === "hunter" ? K.hunterRange : K.meleeRange) - (e.kind === "hunter" ? .4 : 0);
    if (e.wind > 0) { // the hit lands at the end of the wind-up, when the picture shows it
      e.moving = false; e.dir = Math.atan2(t.z - e.z, t.x - e.x); e.wind -= TICK; if (e.wind > 0) return; e.wind = 0; e.cool = K.attackEvery - K.windUp;
      if (dist(e, t) > reach + 1.2) return; const d = e.kind === "raptor" ? (e.team === WILD ? K.wildDamage : K.raptorDamage) * e.genes.size : e.kind === "hunter" ? K.hunterDamage : K.gathererDamage;
      if (e.kind === "hunter") this.events.push({ t: "throw", x: e.x, z: e.z, x2: t.x, z2: t.z }); this.hurt(t, d, e); return;
    }
    if (this.approach(e, t, reach) && e.cool <= 0) e.wind = K.windUp;
  }
  hurt(t: Ent, d: number, by?: Ent) {
    t.hp -= d; this.events.push({ t: "hit", x: t.x, z: t.z, team: t.team, kind: t.kind, by: by?.kind });
    if (by && t.hp > 0 && grown(t) && t.kind !== "gatherer" && (t.order === "idle" || (t.order === "attack" && !isUnit(this.get(t.target) ?? t)))) this.order(t, "attack", by.id, t.x, t.z, true);
    if (t.hp > 0) return; this.events.push({ t: "die", x: t.x, z: t.z, team: t.team, kind: t.kind }); if (t.hasEgg) this.add("egg", WILD, t.x, t.z);
    if ((t.kind === "gatherer" || t.kind === "hunter") && !this.list(e => e.team === t.team && e.kind === t.kind && e.hp > 0).length) { // a tribe needs both to go on
      if (t.team === PLAYER) { this.over = "lose"; this.why = t.kind === "gatherer" ? "gatherers" : "hunters"; } else if (t.kind === "gatherer") this.leave(by?.team === PLAYER);
    }
    if (t.kind === "fire") { this.over = t.team === PLAYER ? "lose" : "win"; if (t.team === ENEMY) this.loot(); }
    if (t.kind === "hut" && by && by.team < 2) { this.res[by.team]!.food += 40; this.res[by.team]!.wood += 30; if (by.team === PLAYER) this.events.push({ t: "msg", x: t.x, z: t.z, text: "Tent raided: +40 food, +30 wood" }); }
    this.remove(t);
  }
  private wild(e: Ent) {
    const n = this.get(e.home), safe = (o: { x: number; z: number }) => [0, 1].some(k => { const f = this.fire(k); return f && dist(o, f) < K.fireLight; });
    if (e.order === "attack") { // chases a thief furthest, but fears the firelight
      const t = this.get(e.target); if (!t || !this.foe(e, t) || safe(t) || (n && dist(e, n) > (t.hasEgg ? K.guardChase * 1.6 : K.guardChase))) { e.wind = 0; return n ? this.order(e, "move", 0, n.x + this.rr(-1.8, 1.8), n.z + 1.6) : this.idle(e); } return this.fight(e, t);
    }
    const thief = n && this.nearest(e, 14, o => o.team !== WILD && o.hasEgg && !safe(o)); const t = thief ?? (n && this.nearest(n, K.guardSight, o => o.team !== WILD && grown(o)));
    if (t) return this.order(e, "attack", t.id); if (e.order === "move") { this.walk(e); if (!e.path.length) this.idle(e); return; }
    e.moving = false; if (n && this.rand() < TICK * .2) this.order(e, "move", 0, n.x + this.rr(-2.6, 2.6), n.z + this.rr(-2.4, 2.6));
  }
  private baby(e: Ent, own?: Ent) {
    if (e.team === WILD) { const f = this.get(e.home); if (e.age > K.babyStays) { this.events.push({ t: "msg", x: e.x, z: e.z, text: "A wild baby ran away" }); return this.remove(e); } if (f && !e.path.length && this.rand() < TICK * .5) e.path = this.findPath(e.x, e.z, f.x + this.rr(-4, 4), f.z + this.rr(-4, 4), .5); this.walk(e); return; }
    const p = this.nearest(e, 99, o => o.kind === "pen" && o.team === e.team && o.progress >= 1) ?? own; if (p && dist(e, p) > RADIUS[p.kind] + 1.6) this.approach(e, p, RADIUS[p.kind] + 1.4); else e.moving = false;
    if (e.age > K.growTime) { this.events.push({ t: "grow", x: e.x, z: e.z, team: e.team, kind: "raptor" }); this.remove(e); this.add("raptor", e.team, e.x, e.z, { dir: e.dir, genes: e.genes, hp: K.raptorHp * e.genes.size, max: K.raptorHp * e.genes.size }); }
  }
  private resume(e: Ent) { e.mate = 0; const b = this.get(e.back); if (e.kind === "gatherer" && b && GIVES[b.kind]) this.order(e, "gather", b.id); else this.idle(e); }
  /** Girl or boy is a coin toss, but never more than three of the same in a row. */
  private birth(team: number, x: number, z: number) {
    let girl = this.rand() < .5; const run = this.luck[team]!; if (run >= 3) girl = false; if (run <= -3) girl = true; this.luck[team] = girl ? Math.max(1, run + 1) : Math.min(-1, run - 1);
    this.add("child", team, x, z, { girl }); this.events.push({ t: "born", x, z, team, kind: "child", text: team === PLAYER ? `A ${girl ? "girl" : "boy"} was born` : undefined });
  }
  private lay(pen: Ent, a: Ent, b: Ent) { // the young one lands between its parents, a little better or worse
    const mix = (k: keyof Genes, wide: number, lo: number, hi: number, up = 0) => Math.max(lo, Math.min(hi, (a.genes[k] + b.genes[k]) / 2 + up + this.rr(-wide, wide)));
    pen.eggs.push(K.hatchTime); pen.genes = { size: mix("size", .08, .8, 1.35, .02), quick: mix("quick", .08, .8, 1.35, .02), tint: mix("tint", .4, -1, 1) }; this.events.push({ t: "save", x: pen.x, z: pen.z, team: pen.team, text: pen.team === PLAYER ? "Your raptors laid an egg" : undefined });
  }
  private child(e: Ent, own?: Ent) {
    if (e.age > K.childGrow) { const kind = e.girl ? "gatherer" : "hunter"; this.events.push({ t: "grow", x: e.x, z: e.z, team: e.team, kind }); this.remove(e); this.add(kind, e.team, e.x, e.z, { dir: e.dir }); return; }
    if (own && !e.path.length && this.rand() < TICK * .4) e.path = this.findPath(e.x, e.z, own.x + this.rr(-4, 4), own.z + this.rr(-4, 4), .5); this.walk(e);
  }
  private building(e: Ent) {
    for (let i = e.eggs.length - 1; i >= 0; i--) {
      e.eggs[i]! -= TICK; if (e.eggs[i]! > 0) continue; e.eggs.splice(i, 1); const pen = e.kind === "pen", x = e.x + (pen ? 0 : 2), z = e.z + (pen ? RADIUS.pen + .6 : 1.4), wild = { size: this.rr(.9, 1.12), quick: this.rr(.9, 1.12), tint: this.rr(-.6, .6) };
      this.stats.hatched += e.team === PLAYER ? 1 : 0; this.events.push({ t: "hatch", x, z, team: e.team, kind: e.kind }); if (e.team === PLAYER) this.add("baby", pen ? e.team : WILD, x, z, { home: e.id, genes: pen ? e.genes : wild }); else this.add("raptor", e.team, x, z);
    }
  }
  // ---- the other tribe
  /** Offline, a beaten tribe gives up everything. Online raids between players should only take a part. */
  private loot() { const l = this.res[ENEMY]!, r = this.res[PLAYER]!, f = this.fire(PLAYER); r.food += l.food; r.wood += l.wood; r.stone += l.stone; this.res[ENEMY] = { food: 0, wood: 0, stone: 0 }; return { ...l, home: f }; }
  /** Without gatherers they cannot live here: everything they built goes, and they walk off the map. */
  private leave(raided: boolean) {
    this.gone = true; const f = this.fire(ENEMY); this.events.push({ t: "msg", x: f?.x ?? 0, z: f?.z ?? 0, text: "The other tribe lost its last gatherer and is leaving" });
    if (raided) { const l = this.loot(), n = this.list(e => e.team === ENEMY && isBuilding(e)).reduce((a, e) => a + e.eggs.length, 0); for (let i = 0; i < n; i++) l.home?.eggs.push(K.hatchTime + i * 12); this.events.push({ t: "msg", x: 0, z: 0, text: `You took everything: ${l.food} food, ${l.wood} wood, ${l.stone} stone${n ? `, ${n} egg${n > 1 ? "s" : ""}` : ""}` }); }
    for (const e of this.list(e => e.team === ENEMY)) { if (isBuilding(e)) { this.events.push({ t: "die", x: e.x, z: e.z, team: ENEMY, kind: e.kind }); this.remove(e); } }
    for (const e of this.list(e => e.team === ENEMY && e.hp > 0)) { this.order(e, "move", 0, SIZE - 2, 2); e.back = e.age + 40; }
  }
  private tribe() {
    const f = this.fire(ENEMY), mine = this.fire(PLAYER); if (!f || !mine) return;
    this.enemyTrain -= TICK; if (this.enemyTrain <= 0) { // they grow by having children too
      this.enemyTrain = K.tribeTrain; const own = this.list(e => e.team === ENEMY), women = own.filter(e => e.kind === "gatherer"), tents = own.filter(e => e.kind === "hut"), home = tents.find(e => e.progress >= 1);
      if (this.pop(ENEMY) >= this.cap(ENEMY)) { const half = tents.find(e => e.progress < 1); if (half) this.order(women[0]!, "build", half.id); else if (tents.length < 4) find: for (let r = 5; r < 12; r += .7) for (let a = 0; a < 6.3; a += .4) { const x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r; if (this.canBuild("hut", x, z)) { this.order(women[0]!, "build", this.add("hut", ENEMY, x, z, { progress: .01 }).id); break find; } } }
      else if (home && own.some(e => e.kind === "hunter") && this.pop(ENEMY) < 4 + this.t / K.tribeGrow) this.birth(ENEMY, home.x, home.z + RADIUS.hut + .5);
    }
    this.nextRaid -= TICK;
    if (this.nextRaid <= 0) {
      this.nextRaid = K.raidEvery; const h = this.list(e => e.team === ENEMY && (e.kind === "hunter" || e.kind === "raptor") && e.order === "idle"), men = this.list(e => e.team === ENEMY && e.kind === "hunter"); if (men.length && men.every(e => h.includes(e))) h.splice(h.indexOf(men[0]!), 1); h.splice(2 + this.wave++); if (!h.length) return; // one hunter always stays home
      this.events.push({ t: "raid", x: mine.x, z: mine.z, text: "Raiders are coming!" }); const loot = mine.eggs.length ? mine : this.list(e => e.team === PLAYER && e.kind === "pen" && e.eggs.length > 0)[0]; h.forEach((e, i) => this.order(e, i === 0 && e.kind === "hunter" && loot ? "steal" : "attack", loot && i === 0 && e.kind === "hunter" ? loot.id : mine.id));
    }
    for (const e of this.ents.values()) if (e.team === ENEMY && e.order === "attack" && !e.auto && this.get(e.target)?.kind === "fire" && e.wind <= 0) { const u = this.nearest(e, 6, o => o.team === PLAYER && grown(o)); if (u) this.order(e, "attack", u.id); }
    for (const e of this.ents.values()) if (e.team === ENEMY && e.order === "idle" && (e.kind === "hunter" || e.kind === "raptor")) { if (dist(e, mine) < 20 && !e.hasEgg) this.order(e, "attack", mine.id); else if (dist(e, f) > 7 && this.free(f.x, f.z + 3.4)) this.order(e, "move", 0, f.x + this.rr(-3, 3), f.z + 3.4); }
  }
}
