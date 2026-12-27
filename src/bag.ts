// The bag: seeds you can plant, and every egg that is on its way.
import { PLAYER, type Seed, type Sim } from "./sim.ts";
import { DINO, K } from "./constants.ts";
import { icon } from "./icons.ts";

const el = <T extends keyof HTMLElementTagNameMap>(tag: T, text = "", cls = "") => { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e; };
export function bagPanel(sim: Sim, plant: (k: Seed) => void) {
  const box = el("div", "", "bag");
  const row = (pic: string, name: string, count: string, note: string, go?: () => void) => { const r = el("div", "", "item"), t = el("div"), n = el("b", name), c = el("span", count); n.append(" ", c); t.append(n, el("small", note)); r.append(icon(pic, 2), t); if (go) { const b = el("button", "Plant"); b.setAttribute("aria-label", `Plant ${name.toLowerCase()}`); b.onclick = go; r.append(b); } box.append(r); };
  const tree = sim.spare("tree", PLAYER), berry = sim.spare("berry", PLAYER);
  row("treeSeed", "Tree seeds", `x ${tree}`, tree ? `Ready to cut after about ${K.treeGrow} seconds` : `Cut down a tree to get ${K.seedsPerTree}`, tree ? () => plant("tree") : undefined);
  row("berrySeed", "Berry seeds", `x ${berry}`, berry ? "Grows into a bush that keeps giving food" : `You get 1 for every ${K.berriesPerSeed} berries`, berry ? () => plant("berry") : undefined);
  const eggs = sim.list(e => e.team === PLAYER && e.eggs.length > 0).flatMap(e => e.eggs.map(g => ({ g, at: e.kind === "pen" ? "In the pen" : "By the fire" })));
  for (const { g, at } of eggs.sort((a, b) => a.g.left - b.g.left).slice(0, 8)) row("oneEgg", `${DINO[g.species].name} egg`, "", `${at}. Hatches in about ${Math.ceil(g.left)} seconds`);
  if (!eggs.length) row("oneEgg", "Eggs", "x 0", "Steal one from a nest, or let two adults have one"); return box;
}
