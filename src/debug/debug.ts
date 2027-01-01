// Debug controls and asset viewer. Loaded only while developing; `bun run build` leaves this folder out.
import { DEFAULTS, DINO, K, type Species } from "../constants.ts";
import { PLAYER, WILD, isUnit, rival } from "../sim.ts";
import { icon } from "../icons.ts";
import type { game as Game } from "../main.ts";
import * as sound from "../sound.ts";
import assetViewer from "./asset-viewer.ts";

export default function debug(game: typeof Game) {
  Object.assign(window, { game, sound }); if (new URLSearchParams(location.search).has("assets")) return assetViewer(game.view.models);
  const css = document.createElement("style"); css.textContent = `
#debug{width:min(1080px,96vw)}#debug .card{width:100%;height:min(760px,88dvh);display:grid;grid-template-rows:auto auto 1fr;gap:10px;text-align:left}
#debug header{display:flex;align-items:center;gap:8px 18px;flex-wrap:wrap}#debug h2{margin:0}#debug header button{margin-left:auto;min-height:44px}
#debug .live{display:flex;flex-wrap:wrap;gap:4px 18px;color:#cdb68c}#debug .live b{font-weight:400;color:#ffe9a8}
#debug nav{display:flex;flex-wrap:wrap;gap:4px}#debug nav button{min-width:104px;min-height:46px}
#debug .page{overflow:auto;overscroll-behavior:contain;background:#1c120d;box-shadow:inset 0 0 0 3px #140b08;padding:12px 14px;display:grid;align-content:start;gap:8px}
#debug h3{font:400 26px/1.2 "Jersey 15",monospace;color:#ffe9a8;margin:8px 0 0}#debug h3:first-child{margin-top:0}
#debug .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:6px}#debug .grid button{display:grid;justify-items:center;align-content:center;gap:4px;min-height:56px}
#debug .nums{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:4px 24px}#debug .nums label{display:grid;grid-template-columns:1fr 92px;align-items:center;gap:10px;min-height:44px}#debug .nums .new{color:#ffb35a}
#debug input{font:22px/1 "Jersey 15",monospace;color:var(--bone);background:#0d0907;border:0;box-shadow:inset 0 0 0 2px #6a5140;padding:8px 10px;width:100%;min-height:40px;-webkit-user-select:text;user-select:text}#debug input:focus-visible{outline:3px solid #ffd873}
@media(max-width:700px){#debug .card{height:92dvh}#debug nav button{flex:1 0 30%;min-width:0;font-size:20px}#debug .grid{grid-template-columns:repeat(2,minmax(0,1fr))}#debug .grid button{font-size:20px;letter-spacing:-.4px;border-width:12px 8px;padding:0}#debug .page{padding:10px 8px}#debug .live{font-size:18px;order:1;width:100%}#debugBtn{position:fixed;right:8px;top:calc(var(--under) + 180px)}}`; document.head.append(css);
  const box = document.createElement("dialog"), card = document.createElement("div"), live = document.createElement("div"), nav = document.createElement("nav"), page = document.createElement("div"); box.id = "debug"; box.setAttribute("aria-label", "Debug"); card.className = "card"; live.className = "live"; page.className = "page"; box.append(card);
  const el = (tag: string, text = "") => { const e = document.createElement(tag); e.textContent = text; return e; }, fire = () => game.sim.fire(PLAYER)!, own = () => game.sim.list(e => e.team === PLAYER);
  const shut = el("button", "Close") as HTMLButtonElement; shut.onclick = () => box.close(); const head = el("header"); head.append(el("h2", "Debug"), live, shut); card.append(head, nav, page);
  const toggle = () => { if (box.open) return box.close(); if (!game.started) return; show(at); tick(); box.showModal(); };
  const tick = () => { const s = game.sim, n = (f: Parameters<typeof s.list>[0]) => s.list(f).length; live.replaceChildren(...([["FPS", game.fps.toFixed(0)], ["Triangles", game.view.gl.info.render.triangles.toLocaleString("en")], ["Things", String(s.ents.size)], ["Animals", String(n(e => e.kind === "dino"))], ["World", String(s.seed)], ["Time", `${Math.floor(s.t / 60)}:${String(Math.floor(s.t % 60)).padStart(2, "0")}`], ["Next raid", game.peace ? "off" : `${Math.max(0, s.nextRaid).toFixed(0)} s`]] as const).map(([k, v]) => { const p = el("span", `${k} `); p.append(el("b", v)); return p; })); }; setInterval(() => { if (box.open) tick(); }, 300);

  // ---- parts of a page
  const title = (t: string) => page.append(el("h3", t));
  /** A row of buttons. on: is this one chosen now? */
  const grid = (list: { name: string; art?: string; on?: () => boolean; go: () => string | void }[]) => { const g = el("div"); g.className = "grid"; const all = list.map(o => { const b = el("button") as HTMLButtonElement; if (o.art) b.append(icon(o.art, 1.5)); b.append(el("span", o.name)); b.onclick = () => { const said = o.go(); if (said) game.say(said); mark(); tick(); }; g.append(b); return b; }), mark = () => list.forEach((o, i) => { if (o.on) all[i]!.setAttribute("aria-pressed", String(o.on())); }); mark(); page.append(g); };
  const near = (r: number) => { const f = fire(), a = Math.random() * 6.28; return [f.x + Math.cos(a) * r, f.z + Math.sin(a) * r] as const; };

  const pages: Record<string, () => void> = {
    World() {
      title("Speed"); grid([["Stop", 0], ["Slow", .25], ["Normal", 1], ["Fast", 3], ["Very fast", 8]].map(([name, v]) => ({ name: name as string, on: () => game.speed === v, go: () => { game.speed = v as number; } })));
      title("Weather"); grid((["sun", "rain", "snow"] as const).map(k => ({ name: { sun: "Sunny", rain: "Rain", snow: "Snow" }[k], art: k, on: () => game.sim.sky === k, go: () => game.sim.change(k) })));
      title("Raids"); grid([{ name: "Start a raid now", go: () => { game.peace = false; game.sim.nextRaid = 0; } }, { name: "Raids on", on: () => !game.peace, go: () => { game.peace = false; } }, { name: "Raids off", on: () => game.peace, go: () => { game.peace = true; } }, { name: "Remove enemy fighters", go: () => { for (const e of game.sim.list(e => rival(e) && isUnit(e) && e.kind !== "gatherer")) game.sim.ents.delete(e.id); } }]);
      title("Land and time"); grid([{ name: "Show the land here", go: () => { game.sim.reveal(game.view.cx, game.view.cz, 60); } }, { name: "Go to the closest tribe", go: () => { const t = game.sim.closest(fire().x, fire().z); if (!t) return "No tribe is close"; game.sim.reveal(t.x, t.z, 22); game.view.cx = t.x; game.view.cz = t.z; box.close(); } }, { name: "Go home", go: () => { game.view.cx = fire().x; game.view.cz = fire().z; box.close(); } }, { name: "Jump half a day", go: () => { game.sim.t += K.dayLength / 2; } }, { name: "Grow all plants", go: () => { for (const e of game.sim.ents.values()) if (e.kind === "tree" || e.kind === "berry") e.progress = 1; } }, { name: "Same world again", go: () => { box.close(); game.restart(game.sim.seed); } }, { name: "New world", go: () => { box.close(); game.restart(); } }]);
    },
    Tribe() {
      title("Resources"); const r = () => game.sim.res[PLAYER]!; grid([...(["food", "wood", "stone"] as const).map(k => ({ name: `+500 ${k}`, art: k, go: () => { r()[k] += 500; } })), { name: "+500 of all", go: () => { r().food += 500; r().wood += 500; r().stone += 500; } }, { name: "+20 hides, bones", go: () => { const q = game.sim.stuff[PLAYER]!; q.hide += 20; q.bone += 20; } }, { name: "+10 seeds", go: () => { const b = game.sim.bag[PLAYER]!; b.tree += 10; b.berry += 10; } }]);
      title("People"); grid([{ name: "New child", art: "child", go: () => { const [x, z] = near(3); game.sim.birth(PLAYER, x, z); } }, { name: "New shaman", art: "shaman", go: () => { if (game.sim.shaman()) return "There is one already"; const g = own().find(e => e.kind === "gatherer"); if (!g) return "You need a gatherer"; g.kind = "shaman"; const p = game.sim.people[g.who]; if (p) p.job = "shaman"; } }, { name: "Grow up now", go: () => { for (const e of own()) if (e.kind === "child" || e.kind === "baby") e.age = 1e6; } }, { name: "Refill health", go: () => { for (const e of own()) e.hp = e.max; } }, { name: "Finish buildings", art: "build", go: () => { for (const e of own()) if (e.progress < 1) { e.progress = 1; e.hp = e.max; } } }]);
      title("Things to use"); grid([{ name: "Egg by the fire", art: "lay", go: () => { fire().eggs.push({ left: 5, species: "raptor" }); } }, { name: "All gear", go: () => { game.sim.made[PLAYER] = { spears: true, armor: true, clothes: true, tools: true }; } }, { name: "+1 saddle", go: () => { game.sim.saddles[PLAYER]!++; } }]);
    },
    Animals() {
      const put = (k: Species, team: number, r: number) => { const [x, z] = near(r); game.sim.add("dino", team, x, z, { species: k }); return `${team === PLAYER ? "Tamed" : "Wild"} ${DINO[k].name} added`; }, all = Object.entries(DINO) as [Species, (typeof DINO)[Species]][];
      title("Add a tamed one"); grid(all.map(([k, d]) => ({ name: d.name, art: k, go: () => put(k, PLAYER, 4) }))); title("Add a wild one near your camp"); grid(all.map(([k, d]) => ({ name: d.name, art: k, go: () => put(k, WILD, 12) })));
      title("Babies"); grid([{ name: "Wild baby", art: "lay", go: () => { const [x, z] = near(3); game.sim.add("baby", WILD, x, z, { home: fire().id }); } }]);
    },
    Numbers() {
      const find = el("input") as HTMLInputElement, rows = el("div"); find.type = "search"; find.placeholder = "Search the numbers"; find.setAttribute("aria-label", "Search the numbers"); page.append(find, rows); rows.style.cssText = "display:grid;gap:8px";
      const words = (k: string) => { const w = k.replace(/([A-Z])/g, " $1").toLowerCase().replace(/\bhp\b/, "health"); return w[0]!.toUpperCase() + w.slice(1); }, draw = () => { rows.replaceChildren(); const q = find.value.trim().toLowerCase(), left = new Set(Object.keys(K) as (keyof typeof K)[]); for (const [name, test] of GROUPS) { const g = el("div"); g.className = "nums"; for (const k of [...left]) { if (!test.test(k)) continue; left.delete(k); if (q && !words(k).toLowerCase().includes(q) && !name.toLowerCase().includes(q)) continue; const l = el("label"), i = el("input") as HTMLInputElement, mark = () => l.classList.toggle("new", K[k] !== DEFAULTS[k]); i.type = "number"; i.step = "any"; i.value = String(K[k]); i.oninput = () => { if (i.value !== "" && Number.isFinite(i.valueAsNumber)) (K as Record<string, number>)[k] = i.valueAsNumber; mark(); }; mark(); l.append(el("span", words(k)), i); g.append(l); } if (g.children.length) rows.append(el("h3", name), g); } if (!rows.children.length) rows.append(el("span", "Nothing has that name")); }; find.oninput = draw; draw();
      grid([{ name: "Reset all numbers", go: () => { Object.assign(K, DEFAULTS); draw(); } }, { name: "Copy the numbers", go: () => { void navigator.clipboard.writeText(JSON.stringify(K, null, 2)); return "Copied"; } }]);
    },
    Tools() { title("Art and sound"); grid([{ name: "Open the asset viewer", go: () => { location.search = "?assets"; } }]); title("Hear a sound"); grid((Object.keys(sound.SOUNDS) as sound.Sound[]).map(k => ({ name: k[0]!.toUpperCase() + k.slice(1), go: () => sound.play(k) }))); },
  }; let at = "World";
  function show(name: string) { at = name; nav.replaceChildren(...Object.keys(pages).map(k => { const b = el("button", k) as HTMLButtonElement; b.setAttribute("aria-pressed", String(k === at)); b.onclick = () => { show(k); (nav.children[Object.keys(pages).indexOf(k)] as HTMLElement).focus(); }; return b; })); page.replaceChildren(); page.scrollTop = 0; pages[name]!(); }
  const open = el("button", "Debug") as HTMLButtonElement; open.id = "debugBtn"; open.onclick = toggle; document.getElementById("top")!.append(open); box.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "`") { e.preventDefault(); toggle(); } }); box.addEventListener("click", e => { if (e.target === box) box.close(); }); window.addEventListener("keydown", e => { if (e.key === "`") toggle(); }); document.querySelector("main")!.append(box);
}
/** Which numbers belong together. The first one that fits wins. */
const GROUPS: [string, RegExp][] = [["What people can see", /^see[A-Z]|^(farmerSees|find|search|scoutStops)/], ["Raids and other tribes", /^(firstRaid|raid|tribe)/], ["Fighting", /Damage|Range|^(windUp|attackEvery|wildPower|guard)/], ["People", /Speed$|Hp$|^(childGrow|familyTime|childChance|shaman|teaches|skillMax|ritual|spirit|calm(?!s)|sense|perTent)/], ["Gathering and plants", /^(gather|carry|farm|tree|berr|seeds|plant|fish|meat|bodyFades)/], ["Animals", /^(hatch|tame|baby|grow|breed|herd|prey|perPen)/], ["Day and weather", /^(day|sun|rain)/], ["Everything else", /./]];
