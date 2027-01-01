// Finding a way over the tiles (A*). It knows nothing about people or rules: you tell it which tiles are open.

export type Way = [number, number][];
export type Ask = {
  sx: number; sz: number; gx: number; gz: number; /** Close enough to the goal. */ reach: number; /** How far around the two ends it looks. */ room: number; /** Tiles along one side of the world. */ size: number;
  /** Can this one stand here? */ open: (i: number, j: number) => boolean;
  /** Can this one also cut the corner here? Nobody walks diagonally past a gate. */ loose: (i: number, j: number) => boolean;
};

const DIAG = Math.SQRT2, STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, DIAG], [1, -1, DIAG], [-1, 1, DIAG], [-1, -1, DIAG]] as const;
/** After this many tiles, check if the goal is shut in, and how many tiles that check may look at. */
const CHECKS = [[250, 1200], [2500, 8000]] as const;

// These are used again for every search. A tile only counts if its mark is from this search.
let cost = new Float64Array(0), from = new Int32Array(0), mark = new Int32Array(0), done = new Int32Array(0), flood = new Int32Array(0), turn = 0;
const keys: number[] = [], tiles: number[] = []; // a heap: the best tile is always first
function push(key: number, n: number) {
  let i = keys.length; keys.push(key); tiles.push(n);
  while (i) { const p = (i - 1) >> 1; if (keys[p]! <= key) break; keys[i] = keys[p]!; tiles[i] = tiles[p]!; i = p; }
  keys[i] = key; tiles[i] = n;
}
function pop() {
  const top = tiles[0]!, key = keys.pop()!, n = tiles.pop()!, l = keys.length; if (!l) return top;
  let i = 0; for (;;) { let c = i * 2 + 1; if (c >= l) break; if (c + 1 < l && keys[c + 1]! < keys[c]!) c++; if (keys[c]! >= key) break; keys[i] = keys[c]!; tiles[i] = tiles[c]!; i = c; }
  keys[i] = key; tiles[i] = n; return top;
}

/** The tiles to walk over, without the first one. If nobody can get there, it leads to the closest place they can reach. edge: the search ran into the edge of the room it had, so a longer way round may exist. */
export function findWay({ sx, sz, gx, gz, reach, room, size, open, loose }: Ask): { way: Way; there: boolean; edge: boolean } {
  const x0 = Math.max(0, Math.floor(Math.min(sx, gx)) - room), z0 = Math.max(0, Math.floor(Math.min(sz, gz)) - room), W = Math.min(size, Math.floor(Math.max(sx, gx)) + room) - x0, H = Math.min(size, Math.floor(Math.max(sz, gz)) + room) - z0;
  if (mark.length < W * H) { const n = W * H; cost = new Float64Array(n); from = new Int32Array(n); mark = new Int32Array(n); done = new Int32Array(n); flood = new Int32Array(n); turn = 0; }
  const s = (Math.floor(sz) - z0) * W + Math.floor(sx) - x0, away = (n: number) => Math.hypot(x0 + n % W + .5 - gx, z0 + (n / W | 0) + .5 - gz), inside = (i: number, j: number) => i >= 1 && j >= 1 && i < W - 1 && j < H - 1;
  const goal = (Math.floor(gz) - z0) * W + Math.floor(gx) - x0; // always close enough, even if its middle is not
  let edge = false; const can = (i: number, j: number, a: number, b: number) => open(x0 + i + a, z0 + j + b) && (!a || !b || (loose(x0 + i + a, z0 + j) && loose(x0 + i, z0 + j + b)));

  // Small areas around the goal that are shut in. Once we know them, we look for the closest place outside them.
  const shut = ++turn; let near = reach, aim = -1;
  /** Fills the area around the goal from the inside. True if it is shut in and we are not in there with it. */
  const shutIn = (most: number) => {
    const todo: number[] = [], now = ++turn, add = (n: number) => { if (flood[n]! !== now && flood[n]! !== shut) { flood[n] = now; todo.push(n); } };
    if (aim >= 0) add(aim); else { const q = Math.ceil(reach) + 1, a = Math.floor(gx) - x0, b = Math.floor(gz) - z0; for (let j = b - q; j <= b + q; j++) for (let i = a - q; i <= a + q; i++) if (inside(i, j) && (j * W + i === goal || away(j * W + i) <= reach + .001)) { if (j * W + i === s) return false; if (open(x0 + i, z0 + j)) add(j * W + i); } }
    for (let k = 0; k < todo.length; k++) { const n = todo[k]!, i = n % W, j = n / W | 0; if (n === s || k > most) return false; for (const [a, b] of STEPS) { if (!inside(i + a, j + b)) return false; const m = n + b * W + a; if (m === s || can(i, j, a, b)) { if (m === s && a && b && !(loose(x0 + i + a, z0 + j) && loose(x0 + i, z0 + j + b))) continue; add(m); } } }
    for (const n of todo) flood[n] = shut; return true;
  };
  /** The closest open tile to the goal that is not in a shut area. */
  const next = () => {
    const a = Math.floor(gx) - x0, b = Math.floor(gz) - z0; let best = -1, d = 1e9, side = 1e9;
    for (let q = 0; q < room && q - 1 <= d; q++) for (let j = b - q; j <= b + q; j++) for (let i = a - q; i <= a + q; i += j === b - q || j === b + q ? 1 : Math.max(1, q * 2)) {
      if (!inside(i, j)) continue; const n = j * W + i; if (flood[n] === shut || (n !== s && !open(x0 + i, z0 + j))) continue;
      const e = away(n), o = Math.hypot(x0 + i + .5 - sx, z0 + j + .5 - sz); if (e < d - .01 || (e < d + .01 && o < side)) { best = n; d = e; side = o; }
    }
    return best;
  };

  for (;;) {
    // from here on we want to get within "near" of T
    const Tx = aim < 0 ? gx : x0 + aim % W + .5, Tz = aim < 0 ? gz : z0 + (aim / W | 0) + .5, off = (n: number) => Math.hypot(x0 + n % W + .5 - Tx, z0 + (n / W | 0) + .5 - Tz);
    const left = (n: number) => { const a = Math.abs(x0 + n % W + .5 - Tx), b = Math.abs(z0 + (n / W | 0) + .5 - Tz); return Math.max(0, Math.max(a, b) + (DIAG - 1) * Math.min(a, b) - near * 1.0824); }; // never more than the real way, because steps only go in eight directions
    const now = ++turn; keys.length = tiles.length = 0; cost[s] = 0; from[s] = -1; mark[s] = now; push(left(s), s);
    let end = -1, best = s, close = away(s), count = 0, check = 0, again = false;
    while (keys.length) {
      const n = pop(); if (done[n] === now) continue; done[n] = now; const d = away(n); if (d < close) { close = d; best = n; } if (off(n) <= near + .001 || (aim < 0 && n === goal)) { end = n; break; }
      if (check < CHECKS.length && ++count > CHECKS[check]![0]) { if (shutIn(CHECKS[check++]![1])) { do aim = next(); while (aim >= 0 && aim !== s && shutIn(CHECKS[0][1])); near = 0; if (aim < 0) { check = CHECKS.length; aim = -1; near = reach; } else { again = true; break; } } }
      const i = n % W, j = n / W | 0, g = cost[n]!;
      for (const [a, b, c] of STEPS) {
        if (!inside(i + a, j + b)) { edge = true; continue; } const m = n + b * W + a; if (done[m] === now || !can(i, j, a, b)) continue;
        const v = g + c; if (mark[m] !== now || v < cost[m]! - 1e-9) { mark[m] = now; cost[m] = v; from[m] = n; push(v + left(m) * 1.0001, m); } // the tiny bit extra makes it go straight on when two ways are just as long
      }
    }
    if (again) continue;
    const way: Way = []; for (let n = end >= 0 ? end : best; n !== s && n >= 0; n = from[n]!) way.push([x0 + n % W + .5, z0 + (n / W | 0) + .5]);
    return { way: way.reverse(), there: end >= 0 && aim < 0, edge: edge && end < 0 };
  }
}
