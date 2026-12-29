// The family tree: one row per generation, with lines from parents to children. Choose someone to see their family.
import { PLAYER, type Sim } from "./sim.ts";
import { icon } from "./icons.ts";

const W = 112, H = 104, GAP = 14, ROW = 34; // the size of a card, and the space for the name of a row
const el = (tag: string, cls = "", text = "") => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
const big = (s: string) => s[0]!.toUpperCase() + s.slice(1);

export function familyTree(sim: Sim, find: HTMLButtonElement, visit: (who: number) => void) {
  const P = sim.people, box = el("div", "family"), tree = el("div", "tree"), inner = el("div"), info = el("div", "kin"), cards: HTMLElement[] = [], X: number[] = [], Y: number[] = [];
  tree.setAttribute("role", "group"); tree.setAttribute("aria-label", "Family tree"); info.setAttribute("aria-live", "polite"); tree.append(inner); box.append(tree, info);
  const kids = (i: number) => P.flatMap((p, k) => p.mum === i || p.dad === i ? [k] : []), partners = (i: number) => [...new Set(kids(i).map(k => P[k]!.mum === i ? P[k]!.dad : P[k]!.mum))], parents = (i: number) => P[i]!.mum >= 0 ? [P[i]!.mum, P[i]!.dad] : [], twins = (i: number) => P[i]!.mum < 0 ? [] : P.flatMap((p, k) => k !== i && p.mum >= 0 && (p.mum === P[i]!.mum || p.dad === P[i]!.dad) ? [k] : []);
  const work = (i: number) => { const p = P[i]!; return p.died ? "Died" : !p.grown ? p.girl ? "Girl" : "Boy" : big(p.job ?? "gatherer"); }, face = (i: number, scale: number) => icon(`face-${P[i]!.grown ? P[i]!.job ?? "gatherer" : "child"}${P[i]!.girl ? "-girl" : ""}`, scale);

  // ---- where everyone stands: couples side by side, and children under their parents
  const rows: number[][] = []; P.forEach((p, i) => (rows[p.gen] ??= []).push(i));
  type Couple = { mum: number; dad: number; kids: number[]; lane: number }; const couples: Couple[] = []; P.forEach((p, i) => { if (p.mum < 0) return; const c = couples.find(c => c.mum === p.mum && c.dad === p.dad); if (c) c.kids.push(i); else couples.push({ mum: p.mum, dad: p.dad, kids: [i], lane: 0 }); });
  let y = 0; for (const row of rows.filter(Boolean)) {
    const want = (i: number) => { const q = parents(i); return q.length ? (X[q[0]!]! + X[q[1]!]!) / 2 : Infinity; }, sorted = [...row].sort((a, b) => want(a) - want(b) || a - b), out: number[] = [];
    for (const i of sorted) { if (out.includes(i)) continue; out.push(i); for (const q of partners(i)) if (sorted.includes(q) && !out.includes(q)) out.push(q); }
    // start in the middle of the parents, then push cards apart until nobody overlaps
    const near = out.map((i, k) => { const w = want(i); return w < Infinity ? w + (P[i]!.mum >= 0 ? (kids(P[i]!.mum).filter(q => row.includes(q)).indexOf(i) - (kids(P[i]!.mum).filter(q => row.includes(q)).length - 1) / 2) * (W + GAP) : 0) : NaN; });
    near.forEach((v, k) => { if (Number.isNaN(v)) near[k] = k ? near[k - 1]! + W + GAP : (near.find(q => !Number.isNaN(q)) ?? 0); }); const at: number[] = []; near.forEach((v, k) => at.push(k ? Math.max(v, at[k - 1]! + W + GAP) : v)); const off = at.reduce((a, v, k) => a + near[k]! - v, 0) / at.length;
    // each couple gets its own height for its line, so lines never lie on top of each other
    out.forEach((i, k) => { X[i] = Math.round(at[k]! + off); Y[i] = y + ROW; });
    y += ROW + H; const next = rows[P[out[0]!]!.gen + 1]; if (next) y += 22;
  }
  const left = Math.min(...X); X.forEach((_, i) => { X[i] = X[i]! - left + W / 2 + 14; }); const lanes = new Map<number, number[][]>();
  for (const c of [...couples].sort((a, b) => X[a.mum]! - X[b.mum]!)) { const g = P[c.mum]!.gen, l = lanes.get(g) ?? []; lanes.set(g, l); const xs = [X[c.mum]!, X[c.dad]!, ...c.kids.map(k => X[k]!)], a = Math.min(...xs), b = Math.max(...xs); let n = l.findIndex(r => r.every((v, i) => i % 2 || b + 8 < v || a - 8 > r[i + 1]!)); if (n < 0) n = l.push([]) - 1; l[n]!.push(a, b); c.lane = n; }
  let more = 0; rows.forEach((row, g) => { for (const i of row) Y[i] = Y[i]! + more; more += (lanes.get(g)?.length ?? 0) * 9; }); const wide = Math.max(...X) + W / 2 + 14, tall = Math.max(...Y) + H + 16; inner.style.cssText = `width:${wide}px;height:${tall}px`;

  // ---- the lines
  const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"); svg.setAttribute("aria-hidden", "true"); svg.setAttribute("width", String(wide)); svg.setAttribute("height", String(tall)); inner.append(svg);
  const lines = couples.map(c => { const g = document.createElementNS(NS, "g"), path = (d: string) => { const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); g.append(p); return p; }, a = Math.min(X[c.mum]!, X[c.dad]!), b = Math.max(X[c.mum]!, X[c.dad]!), low = Y[c.mum]! + H + 8 + c.lane * 9, ends = [a, b, ...c.kids.map(k => X[k]!)]; path(`M${X[c.mum]} ${Y[c.mum]! + H - 6}V${low}M${X[c.dad]} ${Y[c.dad]! + H - 6}V${low}M${Math.min(...ends)} ${low}H${Math.max(...ends)}`); const down = c.kids.map(k => [k, path(`M${X[k]} ${low}V${Y[k]! + 6}`)] as const); svg.append(g); return { c, g, down }; });

  rows.forEach((row, g) => { if (!row) return; const t = el("h3", "", g ? `Generation ${g + 1}` : "The first people"); const line = el("div", "rowName"); line.style.top = `${Y[row[0]!]! - ROW + 4}px`; line.append(t); inner.append(line); });
  for (const i of rows.flatMap(r => (r ?? []).slice().sort((a, b) => X[a]! - X[b]!))) {
    const p = P[i]!, b = el("button", p.died ? "dead" : "") as HTMLButtonElement; b.style.left = `${X[i]! - W / 2}px`; b.style.top = `${Y[i]}px`; b.append(face(i, 2), el("b", "", p.name), el("small", "", work(i))); b.setAttribute("aria-label", `${p.name}, ${work(i)}`);
    if (p.job === "shaman" && !p.died) b.classList.add("holy"); b.onclick = () => choose(i); cards[i] = b; inner.append(b);
  }

  // ---- who you chose, and their family
  const fact = (name: string, text: string) => { const d = el("span"); d.append(el("i", "", name), text); return d; };
  function choose(i: number, move = false) {
    const p = P[i]!, e = sim.list(e => e.team === PLAYER && e.who === i)[0], close = new Set([i, ...parents(i), ...kids(i), ...partners(i), ...twins(i)]); tree.classList.add("chosen"); cards.forEach((c, k) => { c.classList.toggle("kinCard", close.has(k)); c.classList.toggle("me", k === i); c.setAttribute("aria-pressed", String(k === i)); });
    for (const { c, g, down } of lines) { const own = c.mum === i || c.dad === i, from = p.mum === c.mum && p.dad === c.dad; g.setAttribute("class", own ? "own" : from ? "from" : ""); if (own || from) svg.append(g); for (const [, d] of down) d.setAttribute("class", ""); }
    info.replaceChildren(); const who = el("div", "who"), about = el("div", "about"), facts = el("div", "facts"), links = el("div", "links"), top = el("div", "name"); who.append(face(i, 3)); top.append(el("b", "", p.name), el("small", "", p.died ? `Died after ${Math.max(1, Math.round(p.died / 60))} minutes` : work(i))); top.append(facts); about.append(top, links); info.append(who, about);
    if (e) { const h = el("span", "life"), f = el("s"); f.style.width = `${Math.round(e.hp / e.max * 100)}%`; h.append(el("i", "", "Health"), el("em")); h.querySelector("em")!.append(f); facts.append(h); } if (p.skill) facts.append(fact("Skill", `+${Math.round(p.skill * 100)}%`));
    const link = (name: string, list: number[]) => { if (!list.length) return; const d = el("div", "link"); d.append(el("i", "", name)); for (const k of list) { const b = el("button", P[k]!.died ? "dead" : "", P[k]!.name) as HTMLButtonElement; b.onclick = () => { choose(k, true); cards[k]!.focus({ preventScroll: true }); }; d.append(b); } links.append(d); };
    if (p.mum >= 0) link("Parents", parents(i)); else if (p.gen || p.born > 0) facts.append(fact("From", "another tribe")); link(partners(i).length > 1 ? "Partners" : "Partner", partners(i)); link("Children", kids(i)); link("Siblings", twins(i));
    find.disabled = !e; find.onclick = () => visit(i); find.textContent = e ? `Find ${p.name}` : `${p.name} died`; if (move) center(i, true);
  }
  const center = (i: number, soft = false) => tree.scrollTo({ left: X[i]! - tree.clientWidth / 2, top: Y[i]! + H / 2 - tree.clientHeight / 2, behavior: soft && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "auto" });
  // drag with the mouse to look around; fingers can already do that
  let from: { x: number; y: number; l: number; t: number; far: boolean } | undefined; tree.addEventListener("pointerdown", e => { if (e.pointerType === "mouse" && e.button === 0 && e.offsetX < tree.clientWidth) from = { x: e.clientX, y: e.clientY, l: tree.scrollLeft, t: tree.scrollTop, far: false }; });
  tree.addEventListener("pointermove", e => { if (!from) return; if (!(e.buttons & 1)) { from = undefined; return; } const x = e.clientX - from.x, y = e.clientY - from.y; if (!from.far && Math.hypot(x, y) < 5) return; if (!from.far) { from.far = true; tree.setPointerCapture(e.pointerId); } tree.scrollLeft = from.l - x; tree.scrollTop = from.t - y; });
  tree.addEventListener("click", e => { if (from?.far) { e.stopPropagation(); e.preventDefault(); } from = undefined; }, true);
  return { box, draw: (who?: number) => { const live = P.flatMap((p, i) => p.died ? [] : [i]), first = who ?? live.find(i => kids(i).length && parents(i).length) ?? live[0] ?? 0; choose(first); center(first); } };
}
