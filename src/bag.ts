// The bag: what you can make from a hunt, seeds you can plant, and every egg that is on its way.
import { PLAYER, type Item, type Seed, type Sim } from "./sim.ts";
import { DINO, K, MAKE } from "./constants.ts";
import { icon } from "./icons.ts";

const el = <T extends keyof HTMLElementTagNameMap>(tag: T, text = "", cls = "") => { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e; };
const PARTS = ["hide", "bone", "wood", "stone"] as const;
const have = (sim: Sim) => ({ ...sim.stuff[PLAYER]!, wood: sim.res[PLAYER]!.wood, stone: sim.res[PLAYER]!.stone });
/** Why something cannot be made yet, or nothing if it can. */
export const makeWhy = (sim: Sim, k: Item) => { const h = have(sim); return PARTS.filter(p => h[p] < MAKE[k][p]).join(", "); };

/** The part of the bag that is open. It stays open when you come back. */
let tab = "Make";

export function bagPanel(sim: Sim, plant: (k: Seed) => void, make: (k: Item) => void) {
  const all = el("div", "", "pouch"), tabs = el("div", "", "tabs"), h = have(sim), said = (p: string, n: number) => p === "hide" || p === "bone" ? `${n} ${p}${n === 1 ? "" : "s"}` : `${n} ${p}`;
  let box = el("div", "", "bag"); tabs.setAttribute("role", "group"); tabs.setAttribute("aria-label", "Parts of your bag"); all.append(tabs);
  const pages: [HTMLButtonElement, HTMLElement][] = [], show = () => { for (const [b, p] of pages) { const on = b.dataset.tab === tab; b.setAttribute("aria-pressed", String(on)); p.hidden = !on; } };
  /** Starts a new page with its own tab, and a number when something waits there. */
  const page = (name: string, count: number) => { const b = el("button", name); if (count) b.append(el("em", String(count))); b.dataset.tab = name; b.onclick = () => { tab = name; show(); }; tabs.append(b); box = el("div", "", "bag"); pages.push([b, box]); all.append(box); };
  const head = (t: string) => { const q = el("h3", t); box.append(q); return q; };
  const row = (pic: string, name: string, count: string, note: string, go?: () => void) => { const r = el("div", "", "item"), t = el("div"), n = el("b", name), c = el("span", count); n.append(" ", c); t.append(n, el("small", note)); r.append(icon(pic, 2), t); if (go) { const b = el("button", "Plant"); b.setAttribute("aria-label", `Plant ${name.toLowerCase()}`); b.onclick = go; r.append(b); } box.append(r); return { r, t }; };
  const ready = (Object.keys(MAKE) as Item[]).filter(k => !sim.making && !makeWhy(sim, k) && (k === "saddle" || !sim.made[PLAYER]![k])).length; page("Make", ready); const top = head("You have"); for (const p of ["hide", "bone"] as const) { const s = el("span"); s.append(icon(p, 1.5), said(p, h[p])); top.append(s); }
  for (const k of Object.keys(MAKE) as Item[]) {
    const m = MAKE[k], busy = sim.making?.item === k, done = k !== "saddle" && !!sim.made[PLAYER]![k], why = makeWhy(sim, k), { r, t } = row(k, m.name, k === "saddle" && sim.saddles[PLAYER] ? `x ${sim.saddles[PLAYER]}` : "", busy ? `Ready in ${Math.ceil(sim.making!.left)} seconds` : m.does);
    if (done) { r.append(el("em", "Made")); continue; }
    if (busy) { r.append(el("em", "Making")); continue; }
    const c = el("div", "", "need"); c.setAttribute("aria-label", "Needs " + PARTS.filter(p => m[p]).map(p => said(p, m[p])).join(", ")); c.setAttribute("role", "img"); for (const p of PARTS) if (m[p]) { const s = el("span", "", h[p] < m[p] ? "short" : ""); s.append(icon(p, 1), String(m[p])); c.append(s); } t.append(c);
    const b = el("button", "Make"); b.dataset.item = k; b.setAttribute("aria-label", `Make ${m.name.toLowerCase()}`); if (why || sim.making) b.className = "poor"; b.onclick = () => make(k); r.append(b);
  }
  if (!h.hide && !h.bone && !sim.hunted) box.append(el("p", "Hunt wild dinosaurs to get hides and bones. Your hunters bring them home."));
  if (sim.trophies.length) { head("Trophies"); for (const k of sim.trophies) row(k, k === "rex" ? "T. rex skull" : "Titanoboa skin", "", k === "rex" ? "Your whole tribe hits 10% harder" : "Your whole tribe takes 10% less damage"); }
  const tree = sim.spare("tree", PLAYER), berry = sim.spare("berry", PLAYER); page("Plant", tree + berry);
  row("treeSeed", "Tree seeds", `x ${tree}`, tree ? `Ready to cut after about ${Math.round(K.treeGrow / 60)} minutes` : `Cut down a tree to get ${K.seedsPerTree}`, tree ? () => plant("tree") : undefined);
  row("berrySeed", "Berry seeds", `x ${berry}`, berry ? `Full of berries after about ${Math.round(K.berryGrow / 60)} minutes` : `You get 1 for every ${K.berriesPerSeed} berries`, berry ? () => plant("berry") : undefined);
  const eggs = sim.list(e => e.team === PLAYER && e.eggs.length > 0).flatMap(e => e.eggs.map(g => ({ g, at: e.kind === "pen" ? "In the pen" : "By the fire" }))); page("Eggs", eggs.length);
  for (const { g, at } of eggs.sort((a, b) => a.g.left - b.g.left).slice(0, 8)) row("oneEgg", `${DINO[g.species].name} egg`, "", `${at}. Hatches in about ${Math.ceil(g.left)} seconds`);
  if (!eggs.length) row("oneEgg", "Eggs", "x 0", "Steal one from a nest, or let two adults have one"); show(); return all;
}
