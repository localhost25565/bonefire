// Planning a wall: set corners, move them, see the price, then build it all at once.
import { PLAYER, RADIUS, SIZE, type Sim, gateTiles, isBuilding, isWall, line } from "./sim.ts";
import { COST } from "./constants.ts";

export type Point = { x: number; z: number };
/** ok: will be built. wait: no wood for it yet. there: something already blocks the way. no: too close to a nest. open: left free to walk through. */
export type Spot = Point & { s: "ok" | "wait" | "there" | "no" | "open" };
const same = (a?: Point, b?: Point) => !!a && !!b && a.x === b.x && a.z === b.z, tile = (v: number) => Math.max(1, Math.min(SIZE - 2, Math.floor(v))) + .5, far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

/** Which tiles can be walked to from outside, if the planned ring stood? */
function outside(sim: Sim, corners: Point[], ring: Set<string>) { const x0 = Math.floor(Math.min(...corners.map(c => c.x))) - 4, z0 = Math.floor(Math.min(...corners.map(c => c.z))) - 4, W = Math.floor(Math.max(...corners.map(c => c.x))) + 5 - x0, H = Math.floor(Math.max(...corners.map(c => c.z))) + 5 - z0, seen = new Uint8Array(W * H), at = (i: number, j: number) => (j - z0) * W + i - x0, todo: [number, number][] = []; for (let i = 0; i < W; i++) todo.push([x0 + i, z0], [x0 + i, z0 + H - 1]); for (let j = 0; j < H; j++) todo.push([x0, z0 + j], [x0 + W - 1, z0 + j]); while (todo.length) { const [i, j] = todo.pop()!; if (i < x0 || j < z0 || i >= x0 + W || j >= z0 + H || seen[at(i, j)] || !sim.free(i + .5, j + .5) || ring.has(`${i + .5},${j + .5}`)) continue; seen[at(i, j)] = 1; todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); } return (x: number, z: number) => !!seen[at(Math.floor(x), Math.floor(z))]; }

export class WallPlan {
  corners: Point[] = []; hover?: Point; spots: Spot[] = []; gate?: Point & { turn: boolean; ok: boolean }; private log: Point[][] = [];
  get closed() { return this.corners.length > 3 && same(this.corners[0], this.corners.at(-1)); }
  get ready() { return this.spots.filter(s => s.s === "ok").length; }
  get waiting() { return this.spots.filter(s => s.s === "wait").length; }
  get price() { const g = this.gate?.ok ? COST.gate! : { wood: 0, stone: 0 }; return { food: 0, wood: (this.ready + this.waiting) * COST.wall!.wood + g.wood, stone: g.stone }; }
  /** The corner under the pointer, or -1. */
  near(p: Point, reach: number) { let best = -1, d = reach; this.corners.forEach((c, i) => { const q = far(c, p); if (q < d) { d = q; best = i; } }); return best; }
  /** Where a corner would go: onto the first corner or an old wall if close, and in a straight line if nearly straight. */
  aim(sim: Sim, p: Point, from = this.corners.at(-1)): Point {
    const first = this.corners[0]; if (first && this.corners.length > 2 && far(first, p) < 1.3) return first;
    const old = sim.list(e => isWall(e) && e.team === PLAYER && far(e, p) < 1.2).sort((a, b) => far(a, p) - far(b, p))[0]; if (old) return { x: old.x, z: old.z };
    let x = tile(p.x), z = tile(p.z); if (from) { const dx = x - from.x, dz = z - from.z, a = Math.abs(dx), b = Math.abs(dz), long = Math.max(a, b); if (a < b * .2) x = from.x; else if (b < a * .2) z = from.z; else if (Math.abs(a - b) < long * .22) { x = tile(from.x + Math.sign(dx) * long); z = tile(from.z + Math.sign(dz) * long); } } return { x, z };
  }
  private note() { this.log.push(this.corners.map(c => ({ ...c }))); }
  add(p: Point) { if (this.closed || same(this.corners.at(-1), p)) return; this.note(); this.corners.push({ ...p }); }
  grab() { this.note(); }
  move(i: number, p: Point) { const end = this.closed; this.corners[i] = { ...p }; if (end && i === 0) this.corners[this.corners.length - 1] = { ...p }; }
  undo() { const c = this.log.pop(); if (c) this.corners = c; return !!c; }
  /** A ring with cut corners around everything you built. */
  ring(sim: Sim) {
    let x0 = SIZE, z0 = SIZE, x1 = 0, z1 = 0; for (const e of sim.list(e => e.team === PLAYER && isBuilding(e) && !isWall(e))) { const r = RADIUS[e.kind] + 2.6; x0 = Math.min(x0, e.x - r); z0 = Math.min(z0, e.z - r); x1 = Math.max(x1, e.x + r); z1 = Math.max(z1, e.z + r); } if (x1 < x0) return;
    x0 = tile(x0); z0 = tile(z0); x1 = tile(x1); z1 = tile(z1); const c = Math.min(3, Math.floor((x1 - x0) / 4), Math.floor((z1 - z0) / 4)); this.note();
    this.corners = [[x0 + c, z0], [x1 - c, z0], [x1, z0 + c], [x1, z1 - c], [x1 - c, z1], [x0 + c, z1], [x0, z1 - c], [x0, z0 + c], [x0 + c, z0]].map(([x, z]) => ({ x: x!, z: z! }));
  }
  /** Works out every piece. A closed ring always gets a gate, or an opening if you can't pay for one, so nobody is locked in. */
  update(sim: Sim) {
    const at = this.closed || !this.hover ? this.corners : [...this.corners, this.hover], seen = new Set<string>(), all: Point[] = [], res = sim.res[PLAYER]!, sides: Point[][] = []; let wood = res.wood; this.gate = undefined;
    for (let i = 0; i < Math.max(1, at.length - 1); i++) { const a = at[i], b = at[i + 1] ?? a; if (!a || !b) break; const run = line(a.x, a.z, b.x, b.z).map(([x, z]) => ({ x, z })); sides.push(run); for (const p of run) { const k = `${p.x},${p.z}`; if (!seen.has(k)) { seen.add(k); all.push(p); } } }
    const gates = sim.list(e => e.kind === "gate" && e.team === PLAYER), hasGate = gates.some(g => gateTiles(g.x, g.z, g.turn).some(([x, z]) => seen.has(`${x},${z}`)));
    if (this.closed && !hasGate) {
      const mid = this.corners[0]!, foe = sim.rivals().filter(t => sim.knows(t)).sort((a, b) => far(a, mid) - far(b, mid))[0] ?? sim.fire(PLAYER) ?? mid; let best = 1e9; const out = outside(sim, this.corners, seen);
      for (const run of sides) { const across = run.every(p => p.z === run[0]!.z), down = run.every(p => p.x === run[0]!.x); if ((!across && !down) || run.length < 5) continue; const mid = (run.length - 1) / 2; for (let i = 2; i < run.length - 2; i++) { const p = run[i]!, score = Math.abs(i - mid) * 2 + far(p, foe) * .3; const [a, b] = down ? [1, 0] : [0, 1]; if (score < best && sim.free(p.x + a, p.z + b) && sim.free(p.x - a, p.z - b) && out(p.x + a, p.z + b) !== out(p.x - a, p.z - b) && sim.canBuild("gate", p.x, p.z, down)) { best = score; this.gate = { ...p, turn: down, ok: false }; } } }
      if (this.gate) { const c = COST.gate!; this.gate.ok = wood >= c.wood && res.stone >= c.stone; if (this.gate.ok) wood -= c.wood; }
    }
    const door = this.gate ? gateTiles(this.gate.x, this.gate.z, this.gate.turn) : [];
    this.spots = all.filter(p => !(this.gate?.ok && door.some(([x, z]) => x === p.x && z === p.z))).map(p => { if (door.some(([x, z]) => x === p.x && z === p.z)) return { ...p, s: "open" }; if (!sim.knows(p)) return { ...p, s: "no" }; if (!sim.free(p.x, p.z) || gates.some(g => gateTiles(g.x, g.z, g.turn).some(([x, z]) => x === p.x && z === p.z))) return { ...p, s: "there" }; if (!sim.canBuild("wall", p.x, p.z)) return { ...p, s: "no" }; if (wood < COST.wall!.wood) return { ...p, s: "wait" }; wood -= COST.wall!.wood; return { ...p, s: "ok" }; });
  }
  /** Orders everything you can pay for. Returns what went wrong, if anything. */
  build(sim: Sim, ids: number[]) {
    this.hover = undefined; this.update(sim); const spots = this.spots.filter(s => s.s === "ok").map(s => [s.x, s.z] as [number, number]), g = this.gate; if (!spots.length && !g?.ok) return this.waiting ? "Not enough wood" : this.corners.length ? "There is no room here" : "Set the corners of your wall first";
    if (g?.ok) sim.cmd(PLAYER, { t: "build", kind: "gate", ids, x: g.x, z: g.z, turn: g.turn }); return spots.length ? sim.cmd(PLAYER, { t: "build", kind: "wall", ids, x: spots[0]![0], z: spots[0]![1], spots }) : "";
  }
}
