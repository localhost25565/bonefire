// The family tree: one row per generation, with lines from parents to children.
import type { Sim } from "./sim.ts";
import { icon } from "./icons.ts";

export function familyTree(sim: Sim, visit: (who: number) => void) {
  const P = sim.people, gen: number[] = [], box = document.createElement("div"), inner = document.createElement("div"), rows: number[][] = []; box.className = "tree"; box.tabIndex = 0; box.setAttribute("role", "group"); box.setAttribute("aria-label", "Family tree"); box.append(inner);
  P.forEach((p, i) => { gen[i] = p.mum >= 0 ? 1 + Math.max(gen[p.mum]!, gen[p.dad]!) : i < 2 ? 0 : Math.max(...gen.slice(0, i)); (rows[gen[i]!] ??= []).push(i); });
  const partners = (i: number) => [...new Set(P.filter(c => c.mum === i || c.dad === i).map(c => c.mum === i ? c.dad : c.mum))], place = new Map<number, number>(), cards = new Map<number, HTMLElement>();
  for (const row of rows) { // keep brothers and sisters under their parents, and couples side by side
    if (!row) continue; const want = (i: number) => { const p = P[i]!; return p.mum >= 0 ? ((place.get(p.mum) ?? 0) + (place.get(p.dad) ?? 0)) / 2 : 1e3; }, sorted = [...row].sort((a, b) => want(a) - want(b) || a - b), out: number[] = [];
    for (const i of sorted) { if (out.includes(i)) continue; out.push(i); for (const q of partners(i)) if (sorted.includes(q) && !out.includes(q)) out.push(q); }
    const line = document.createElement("div"); line.className = "gen"; out.forEach((i, k) => {
      place.set(i, k / Math.max(1, out.length - 1)); const p = P[i]!, b = document.createElement("button"), n = document.createElement("b"), t = document.createElement("small"), pic = icon(p.girl ? "person" : "man", 2); n.textContent = p.name; t.textContent = p.died ? `Died, ${Math.floor(p.died / 60)} min` : !p.grown ? (p.girl ? "Girl" : "Boy") : p.job![0]!.toUpperCase() + p.job!.slice(1); if (p.skill && !p.died) t.textContent += ` +${Math.round(p.skill * 100)}%`; b.append(pic, n, t);
      const from = p.mum >= 0 ? `, child of ${P[p.mum]!.name} and ${P[p.dad]!.name}` : i > 1 ? ", from another tribe" : ""; b.setAttribute("aria-label", `${p.name}, ${t.textContent}${from}`); if (p.died) { b.className = "dead"; b.setAttribute("aria-disabled", "true"); } else b.onclick = () => visit(i); line.append(b); cards.set(i, b);
    }); inner.append(line);
  }
  const draw = () => {
    inner.querySelector("svg")?.remove(); const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"); svg.setAttribute("aria-hidden", "true"); svg.setAttribute("width", String(inner.scrollWidth)); svg.setAttribute("height", String(inner.scrollHeight)); const seen = new Map<string, number>();
    const at = (i: number) => { const c = cards.get(i)!; return { x: Math.round(c.offsetLeft + c.offsetWidth / 2), y: c.offsetTop, b: c.offsetTop + c.offsetHeight }; }, path = (d: string, c: string) => { const e = document.createElementNS(NS, "path"); e.setAttribute("d", d); e.setAttribute("stroke", c); svg.append(e); }, colors = ["#ffb35a", "#d8c49a", "#e0705a", "#9ab870", "#8fb4c4"];
    P.forEach((p, i) => { if (p.mum < 0) return; const key = `${p.mum}-${p.dad}`; let n = seen.get(key); const a = at(p.mum), b = at(p.dad); if (n === undefined) seen.set(key, n = seen.size); const color = colors[n % 5]!, low = Math.max(a.b, b.b) + 6 + n % 4 * 5, mid = Math.round((a.x + b.x) / 2), c = at(i); path(`M${a.x} ${a.b - 4}V${low}H${b.x}V${b.b - 4}`, color); path(`M${mid} ${low}V${c.y - 8 - n % 3 * 4}H${c.x}V${c.y + 4}`, color); }); inner.prepend(svg); box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2;
  };
  return { box, draw };
}
