// PROTOTYPE: built to answer one question, "Is it fun to steal eggs, tame raptors and raid?"
import { type Seed, Sim, SIZE, TICK, PLAYER, ENEMY, WILD, isUnit, isBuilding, isWall, grown, line, gateTiles, gives, type Ent, type Kind, type Building } from "./sim.ts";
import { COST, DINO, K, type Species } from "./constants.ts";
import { View, ZOOM } from "./view.ts";
import { icon, paintIcons } from "./icons.ts";
import { settings, save } from "./settings.ts";
import { play, hear, nature, music, wake, volume } from "./sound.ts";
import { bagPanel } from "./bag.ts";
import { familyTree } from "./family.ts";
import { store, stored, forget } from "./save.ts";
import logo from "../art/logo-clear.png";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const world = $<HTMLCanvasElement>("world"), menu = $<HTMLDialogElement>("menu"), map = $<HTMLCanvasElement>("map");
const wanted = Number(new URLSearchParams(location.search).get("seed")); let seed = wanted > 0 ? Math.floor(wanted) : 1 + (Math.random() * 99999 | 0);
const saved = stored(); let kept = saved && (!wanted || saved.sim.seed === seed) ? saved : undefined, sim = kept?.sim ?? new Sim(seed); const view = new View(world, $<HTMLCanvasElement>("over"), sim);
export const game = { get sim() { return sim; }, view, speed: 1, paused: true, started: false, restart, say, fps: 0, peace: false };
paintIcons(view); for (const e of document.querySelectorAll<HTMLElement>("[data-icon]")) e.prepend(icon(e.dataset.icon!));
const isSeed = (k?: string): k is Seed => k === "tree" || k === "berry";
let placing: Building | Seed | undefined, turned = false, touch = matchMedia("(pointer: coarse)").matches, boxMode = false;

function say(text: string, bad = false) { const p = document.createElement("p"); p.textContent = text; if (bad) p.className = "bad"; const log = $("log"); for (const o of [...log.children]) if (o.textContent === text) o.remove(); log.append(p); while (log.children.length > 3) log.firstChild!.remove(); setTimeout(() => p.remove(), 4200); }
const sel = () => [...view.selected].map(i => sim.get(i)).filter((e): e is Ent => !!e);
const mine = (k?: Kind) => sim.list(e => e.team === PLAYER && grown(e) && (!k || e.kind === k));
/** What to call it on screen. */
const tag = (e: Ent) => e.kind === "dino" || e.kind === "baby" ? e.species : e.kind;
const called = (e: Ent) => sim.people[e.who]?.name ?? "";
view.nameOf = e => e.kind === "dino" ? DINO[e.species].name : e.kind === "baby" ? `Baby ${DINO[e.species].name}` : e.kind === "nest" ? `${DINO[e.species].name} nest` : e.team === PLAYER ? called(e) : "";
function select(list: Ent[], add = false) { if (!add) view.selected.clear(); for (const e of list) view.selected.add(e.id); bar(true); }
function look(e: { x: number; z: number }) { view.cx = e.x; view.cz = e.z; }

// ---- giving orders
function command(px: number, py: number) {
  const ids = sel().filter(e => e.team === PLAYER && isUnit(e)).map(e => e.id); if (!ids.length) return;
  const t = view.pick(px, py, touch ? 6 : 0), g = view.ground(px, py); let why = "";
  if (t && !ids.includes(t.id)) why = sim.cmd(PLAYER, { t: "act", ids, target: t.id }); else { if (sim.free(g.x, g.z)) sim.cmd(PLAYER, { t: "move", ids, ...g }); else why = "Nobody can walk there"; }
  if (why) say(why, true); play(why ? "no" : "order"); view.mark = { x: t?.x ?? g.x, z: t?.z ?? g.z, t: 0, bad: !!why };
}
/** Walls and gates sit on whole tiles, the rest on half tiles. */
const snap = (px: number, py: number) => { const g = view.ground(px, py), f = placing === "wall" || placing === "gate" || isSeed(placing) ? (v: number) => Math.floor(v) + .5 : (v: number) => Math.round(v * 2) / 2; return { x: f(g.x), z: f(g.z) }; };
/** A gate turns to follow your walls. R turns it the other way. */
const gateTurn = (x: number, z: number) => { const w = (a: number, b: number) => sim.list(e => e.kind === "wall" && e.team === PLAYER && e.x === x + a && e.z === z + b).length; return (w(0, 1) + w(0, 2) + w(0, -1) + w(0, -2) > w(1, 0) + w(2, 0) + w(-1, 0) + w(-2, 0)) !== turned; };
function place(px: number, py: number, from?: { x: number; y: number }) { if (isSeed(placing)) return sow(px, py); const { x, z } = snap(px, py), a = from && placing === "wall" ? snap(from.x, from.y) : { x, z }, ids = sel().filter(e => e.kind === "gatherer").map(e => e.id), why = sim.cmd(PLAYER, { t: "build", kind: placing!, ids, x: a.x, z: a.z, x2: x, z2: z, turn: placing === "gate" && gateTurn(x, z) }); if (why) { say(why, true); play("no"); } else { if (placing === "wall") moveGhost({ x: px, y: py }); else stopPlacing(); play("order"); } }
/** Marks a place for a seed. You can go on until the bag is empty. */
function sow(px: number, py: number) { const { x, z } = snap(px, py), seed = placing as Seed, why = sim.cmd(PLAYER, { t: "plant", seed, ids: sel().filter(e => e.kind === "gatherer").map(e => e.id), x, z }); if (why) { say(why, true); return play("no"); } play("order"); if (sim.spare(seed, PLAYER) < 1) stopPlacing(); else { moveGhost({ x: px, y: py }); bar(true); } }
function startPlanting(k: Seed) { if (!useGatherer()) return; placing = k; view.setGhost(k); say(`${touch ? "Tap" : "Click"} the ground to plant. ${touch ? "Press Done" : "Esc"} when you are done`); bar(true); }
function useGatherer() { if (sel().some(e => e.kind === "gatherer")) return true; const g = mine("gatherer").sort((a, b) => +(a.order !== "idle") - +(b.order !== "idle"))[0]; if (!g) { say("You need a gatherer first", true); return false; } select([g]); return true; }
function stopPlacing() { placing = undefined; turned = false; view.setGhost(); bar(true); }
function startPlacing(k: Building) {
  if (placing === k) return stopPlacing(); const no = (["food", "wood", "stone"] as const).find(r => sim.res[0]![r] < COST[k]![r]); if (no) { play("no"); return say(`Not enough ${no}`, true); }
  if (!useGatherer()) return; placing = k; view.setGhost(k); say(k === "wall" ? (touch ? "Drag on the ground to draw a wall" : "Drag to draw a wall. Esc when you are done") : k === "gate" ? (touch ? "Tap your wall to put a gate in it" : "Click your wall to put a gate in it. R turns it") : touch ? "Tap the ground to build" : "Click the ground to build. Esc to cancel"); bar(true);
}
const pair = (t: "family" | "breed") => { const why = sim.cmd(PLAYER, { t, ids: [...view.selected] }); if (why) say(why, true); play(why ? "no" : "order"); bar(true); };

// ---- mouse and touch
const pos = (e: PointerEvent | WheelEvent) => { const r = world.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * view.W, y: (e.clientY - r.top) / r.height * view.H }; };
const fingers = new Map<number, { x: number; y: number; sx: number; sy: number }>(); let drag: { x: number; y: number; far: boolean; pan: boolean } | undefined, last = { t: 0, id: 0 }, mouse = { x: 0, y: 0, on: false };
const pan = (dx: number, dy: number) => { view.cx -= dx / view.zoom; view.cz -= dy / view.zoom / Math.sin(.77); };
world.addEventListener("contextmenu", e => e.preventDefault());
world.addEventListener("click", () => {}); // tells phones the map can be tapped, or they move a tap near a button onto that button
world.addEventListener("pointerdown", e => {
  if (!game.started || menu.open) return; touch = e.pointerType !== "mouse"; const p = pos(e); world.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { ...p, sx: p.x, sy: p.y }); if (fingers.size > 1) { drag = undefined; view.box = undefined; return; }
  if (e.button === 2) { if (placing) stopPlacing(); else command(p.x, p.y); return; } drag = { ...p, far: false, pan: e.button === 1 || (touch && !boxMode && placing !== "wall") };
});
world.addEventListener("pointermove", e => {
  const p = pos(e), f = fingers.get(e.pointerId); mouse = { ...p, on: e.pointerType === "mouse" };
  if (f && fingers.size === 2) { const o = [...fingers.values()].find(q => q !== f)!, d0 = Math.hypot(f.x - o.x, f.y - o.y), d1 = Math.hypot(p.x - o.x, p.y - o.y); if (d0 > 10) view.zoom = Math.max(12, Math.min(36, view.zoom * d1 / d0)); pan((p.x - f.x) / 2, (p.y - f.y) / 2); f.x = p.x; f.y = p.y; return; }
  if (placing) moveGhost(p, drag && !drag.pan ? drag : undefined); if (!f || !drag) return; if (Math.hypot(p.x - f.sx, p.y - f.sy) > (touch ? 8 : 4)) drag.far = true; if (drag.far) { if (drag.pan) pan(p.x - f.x, p.y - f.y); else if (!placing) view.box = { x: drag.x, y: drag.y, X: p.x, Y: p.y }; } f.x = p.x; f.y = p.y;
});
const up = (e: PointerEvent) => {
  const many = fingers.size > 1; fingers.delete(e.pointerId); const d = drag, b = view.box; drag = undefined; view.box = undefined; if (!d || many || e.type === "pointercancel") return; const p = pos(e);
  if (b) { const x0 = Math.min(b.x, b.X), x1 = Math.max(b.x, b.X), y0 = Math.min(b.y, b.Y), y1 = Math.max(b.y, b.Y); let u = mine().filter(q => { const s = view.screen(q.x, .8, q.z); return s.x > x0 && s.x < x1 && s.y > y0 && s.y < y1; }); if (u.some(fights) && !e.shiftKey) u = u.filter(fights); if (boxMode) { boxMode = false; } select(u, e.shiftKey); if (u.length) play("select"); return; }
  if (placing === "wall" && !d.pan) return place(p.x, p.y, d); if (d.far) return; if (placing) return place(p.x, p.y); const t = view.pick(p.x, p.y, touch ? 6 : 0), own = t && t.team === PLAYER && t.kind !== "baby" && t.kind !== "child" ? t : undefined;
  if (own) play("select"); if (own && isUnit(own)) { const now = performance.now(); if (last.id === own.id && now - last.t < 350) select(mine(own.kind).filter(q => { if (tag(q) !== tag(own)) return false; const s = view.screen(q.x, .8, q.z); return s.x > 0 && s.y > 0 && s.x < view.W && s.y < view.H; })); else if (e.shiftKey && view.selected.has(own.id)) { view.selected.delete(own.id); bar(true); } else select([own], e.shiftKey); last = { t: now, id: own.id }; return; }
  if (touch && sel().some(isUnit) && !(own && own.kind === "fire" && !sel().some(q => q.carry || q.hasEgg))) return command(p.x, p.y); if (!own && t && (t.kind === "nest" || t.kind === "dino" || t.kind === "baby")) say(`${DINO[t.species].name}: ${DINO[t.species].job}`); select(own ? [own] : []);
};
world.addEventListener("pointerup", up); world.addEventListener("pointercancel", up);
world.addEventListener("wheel", e => { e.preventDefault(); if (!menu.open) view.zoom = Math.max(12, Math.min(36, view.zoom * (e.deltaY > 0 ? .9 : 1.11))); }, { passive: false });
function moveGhost(p: { x: number; y: number }, from?: { x: number; y: number }) {
  if (!placing) return; const { x, z } = snap(p.x, p.y); if (placing === "wall") { const a = from ? snap(from.x, from.y) : { x, z }; let wood = sim.res[0]!.wood; view.tiles = line(a.x, a.z, x, z).map(([X, Z]) => { const ok = sim.canBuild("wall", X, Z) && wood >= COST.wall!.wood; if (ok) wood -= COST.wall!.wood; return { x: X, z: Z, ok }; }); return; }
  if (!view.ghost) return; view.ghost.mesh.position.set(x, 0, z); const turn = placing === "gate" && gateTurn(x, z); view.ghost.mesh.rotation.y = turn ? Math.PI / 2 : 0; view.ghost.ok = isSeed(placing) ? sim.canPlant(x, z) : sim.canBuild(placing, x, z, turn); if (placing === "gate") view.tiles = gateTiles(x, z, turn).map(([X, Z]) => ({ x: X, z: Z, ok: view.ghost!.ok }));
}
const keys = new Set<string>(); let tabbing = false; // moving through the buttons with Tab? Then Space presses the button
window.addEventListener("keydown", e => { if (e.key === "Tab") tabbing = true; }, true); window.addEventListener("pointerdown", () => tabbing = false, true);
window.addEventListener("keydown", e => {
  if (e.key === "Escape") { if (menu.open) return; e.preventDefault(); if (placing) stopPlacing(); else if (view.selected.size) select([]); else if (game.started) pause(); return; } if (menu.open || !game.started || e.ctrlKey || e.metaKey || (e.target instanceof HTMLInputElement)) return; const k = e.key.toLowerCase(); keys.add(k);
  if (e.repeat) return; if (k === "c") pair("family"); if (k === "e") pair("breed"); if (k === "b") startPlacing("hut"); if (k === "p") startPlacing("pen"); if (k === "m") startPlacing("farm"); if (k === "l") startPlacing("wall"); if (k === "g") startPlacing("gate"); if (k === "t") family(); if (k === "q") bag(); if (k === "r" && placing) { turned = !turned; moveGhost(mouse); } if (k === "delete" || k === "backspace") remove(); if (k === "f") fighters(); if (k === "i") idle(); if (k === " " && !(e.target instanceof HTMLButtonElement && tabbing)) { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); view.zoom = ZOOM; look(sim.fire(PLAYER) ?? { x: SIZE / 2, z: SIZE / 2 }); }
});
window.addEventListener("keyup", e => keys.delete(e.key.toLowerCase())); addEventListener("blur", () => keys.clear()); addEventListener("resize", () => view.resize());
window.addEventListener("pagehide", () => keep()); document.addEventListener("visibilitychange", () => { if (document.hidden) keep(); if (document.hidden && game.started && !menu.open) pause(); });
const fights = (e: Ent) => e.kind !== "gatherer" && !(e.kind === "dino" && DINO[e.species].gives), works = (e: Ent) => !fights(e);
const removable = () => sel().filter(e => e.team === PLAYER && isBuilding(e) && e.kind !== "fire");
const remove = () => { const u = removable(); if (!u.length) return; const why = sim.cmd(PLAYER, { t: "remove", ids: u.map(e => e.id) }); if (why) { say(why, true); play("no"); } };
const fighters = () => { const u = mine().filter(fights); if (u.length) select(u); else say("You have no fighters yet"); };
const idle = () => { const u = mine().filter(e => works(e) && e.order === "idle"); if (u.length) { select(u); look(u[0]!); } else say("Every gatherer is busy"); };

// ---- buttons. They stay in the same place, so your hand learns them.
type Act = { id: string; name: string; key: string; cost?: string; note?: string; more?: number; ok: boolean; on?: boolean; go: () => void };
let shown = "";
const cost = (k: string) => { const c = COST[k]!; return [c.food && `${c.food} food`, c.wood && `${c.wood} wood`, c.stone && `${c.stone} stone`].filter(Boolean).join(", "); };
function bar(force = false) {
  const u = sel(), r = sim.res[0]!, own = sim.list(e => e.team === PLAYER), kids = own.filter(e => e.kind === "child" || (e.order === "family" && e.id < e.mate)).length, eggs = own.filter(e => e.kind === "baby" || (e.order === "breed" && e.id < e.mate)).length + own.reduce((a, e) => a + (e.kind === "pen" ? e.eggs.length : 0), 0), beasts = mine("dino"), two = beasts.some(e => beasts.some(q => q !== e && q.species === e.species)), one = u.length === 1 && u[0]!.kind === "dino" ? u[0]!.genes : undefined, person = u.length === 1 ? called(u[0]!) : "", gone = removable().length, can = (k: string) => (["food", "wood", "stone"] as const).every(x => r[x] >= COST[k]![x]);
  const names: Record<string, [string, string]> = { gatherer: ["gatherer", "gatherers"], hunter: ["hunter", "hunters"], ...Object.fromEntries(Object.entries(DINO).map(([k, d]) => [k, [d.name, d.name + (k === "raptor" || k === "ptera" ? "s" : "")]])), wolf: ["Dire wolf", "Dire wolves"], farm: ["farm", "farms"], wall: ["wall", "walls"], gate: ["gate", "gates"], fire: ["fire", "fires"], hut: ["tent", "tents"], pen: ["pen", "pens"] }, count = Object.keys(names).map(k => [u.filter(e => tag(e) === k).length, names[k]!] as const).filter(x => x[0]).map(([c, w]) => `${c} ${w[c > 1 ? 1 : 0]}`).join(", ");
  const key = [count, person, gone, one?.size, one?.quick, kids, eggs, can("child"), can("egg") && two, can("hut"), can("pen"), can("wall"), can("gate"), can("farm"), placing, boxMode, touch].join("|"); if (key === shown && !force) return; shown = key;
  const who = $("who"), art: Record<string, string> = { gatherer: "person", hunter: "spear", ...Object.fromEntries(Object.keys(DINO).map(k => [k, k])), wall: "wall", gate: "gate", fire: "fire", hut: "home", pen: "yard", farm: "field" }, chosen = Object.keys(art).map(k => [k, u.filter(e => tag(e) === k).length] as const).filter(x => x[1]); who.replaceChildren(...chosen.flatMap(([k, c]) => { const t = document.createElement("span"); const w = document.createElement("i"); w.textContent = ` ${names[k]![c > 1 ? 1 : 0]}`; if (person) { w.textContent = `, ${names[k]![0]}`; t.append(icon(art[k]!, 1.5), person, w); } else t.append(icon(art[k]!, k === "wall" || k === "gate" ? 1 : 1.5), String(c), w); return [t]; })); if (one) for (const [w, v] of [["Strength", one.size], ["Speed", one.quick]] as const) { const t = document.createElement("span"), d = Math.round(v * 100); t.textContent = `${w} ${d}%`; who.append(t); } if (!count) who.textContent = touch ? "Tap someone to select them" : "Click or drag to select";
  const list: Act[] = [
    { id: "child", name: "Child", key: "C", cost: "child", more: kids, ok: can("child"), go: () => pair("family") }, { id: "lay", name: "Egg", key: "E", cost: "egg", more: eggs, ok: can("egg") && two, go: () => pair("breed") },
    { id: "hut", name: placing === "hut" ? "Cancel" : "Tent", key: "B", cost: "hut", ok: can("hut") || placing === "hut", on: placing === "hut", go: () => startPlacing("hut") }, { id: "pen", name: placing === "pen" ? "Cancel" : "Pen", key: "P", cost: "pen", ok: can("pen") || placing === "pen", on: placing === "pen", go: () => startPlacing("pen") }, { id: "farm", name: placing === "farm" ? "Cancel" : "Farm", key: "M", cost: "farm", ok: can("farm") || placing === "farm", on: placing === "farm", go: () => startPlacing("farm") },
    { id: "wall", name: placing === "wall" ? "Done" : "Wall", key: "L", cost: "wall", ok: can("wall") || placing === "wall", on: placing === "wall", go: () => startPlacing("wall") }, { id: "gate", name: placing === "gate" ? "Cancel" : "Gate", key: "G", cost: "gate", ok: can("gate") || placing === "gate", on: placing === "gate", go: () => startPlacing("gate") },
    { id: "fighters", name: "Fighters", key: "F", note: "Select all", ok: true, go: fighters }, isSeed(placing) ? { id: placing === "tree" ? "treeSeed" : "berrySeed", name: "Done", key: "", note: `${sim.spare(placing, PLAYER)} left`, ok: true, on: true, go: stopPlacing } : { id: "idle", name: "Idle", key: "I", note: "Find them", ok: true, go: idle }];
  if (gone) list.push({ id: "remove", name: "Remove", key: "", note: "Half back", ok: true, go: remove }); if (touch && !gone) list.push({ id: "box", name: boxMode ? "Now drag" : "Group", key: "", note: "Drag", ok: true, on: boxMode, go: () => { boxMode = !boxMode; bar(true); } }); const acts = $("acts"), focus = [...acts.children].indexOf(document.activeElement as Element);
  acts.replaceChildren(...list.map(a => {
    const b = document.createElement("button"), name = document.createElement("span"), low = document.createElement("small"); name.className = "name"; name.textContent = a.name; b.append(icon(a.id), name, low); b.onclick = a.go; b.classList.toggle("poor", !a.ok); if (a.on !== undefined) b.setAttribute("aria-pressed", String(a.on));
    if (a.cost) { const c = COST[a.cost]!; b.setAttribute("aria-label", `${a.name}, ${cost(a.cost)}${a.more ? `, ${a.more} coming` : ""}`); for (const k of ["food", "wood", "stone"] as const) if (c[k]) { const p = document.createElement("span"); if (r[k] < c[k]) p.className = "short"; p.append(icon(k, 1), String(c[k])); low.append(p); } } else { low.textContent = a.note!; low.className = "note"; }
    if (a.key && !touch) { const k = document.createElement("kbd"); k.textContent = a.key; b.append(k); } if (a.more) { const m = document.createElement("em"); m.textContent = `+${a.more}`; b.append(m); const l = document.createElement("i"); l.className = "load"; l.dataset.kind = a.id; b.append(l); } return b;
  })); if (focus >= 0) (acts.children[focus] as HTMLElement | undefined)?.focus();
}

// ---- one goal at a time
function goal(): { text: string; at?: Ent } {
  const l = (f: (e: Ent) => boolean) => sim.list(f), f = sim.fire(PLAYER), near = (a: Ent[]) => a.sort((p, q) => Math.hypot(p.x - f!.x, p.z - f!.z) - Math.hypot(q.x - f!.x, q.z - f!.z))[0], baby = l(e => e.kind === "baby" && e.team === WILD)[0], pen = l(e => e.team === PLAYER && e.kind === "pen")[0], raid = l(e => !sim.gone && e.team === ENEMY && isUnit(e) && !!f && Math.hypot(e.x - f.x, e.z - f.z) < 15)[0], act = touch ? "tap" : "right-click";
  if (!f) return { text: "" }; if (raid) return { text: "Raiders at your camp! Defend the fire", at: raid }; const thief = l(e => !sim.gone && e.team === ENEMY && e.hasEgg)[0]; if (thief) return { text: "Catch the egg thief", at: thief };
  if (baby && pen && pen.progress >= 1) return { text: `Tame the wild baby: select a gatherer and ${act} the baby (${K.tameFood} food)`, at: baby };
  if (!mine("gatherer").some(e => e.order === "gather" || e.order === "return") && !sim.stats.stolen) return { text: `Select your ${mine("gatherer").length > 1 ? "gatherers" : "gatherer"}, then ${act} berries, trees or rocks`, at: near(l(e => e.kind === "berry")) }; const tent = near(l(e => e.team === PLAYER && e.kind === "hut" && e.progress >= 1)); if (tent && !sim.stats.stolen && l(e => e.team === PLAYER && (e.kind === "child" || e.kind === "gatherer" || e.kind === "hunter")).length < 4 && !l(e => e.order === "family").length) return { text: `Have a child (${cost("child")}). A girl grows into a gatherer, a boy into a hunter`, at: tent }; if (!pen) return { text: `Build a pen for dinosaurs (${cost("pen")})`, at: near(l(e => e.kind === "rock")) }; if (pen.progress < 1) return { text: "Your gatherer is building the pen", at: pen };
  if (!sim.planted && sim.bag[PLAYER]!.tree > 3 && !f.eggs.length) return { text: `You have ${sim.bag[PLAYER]!.tree} tree seeds. Open your bag to plant them`, at: f };
  if (f.eggs.length) return { text: `${DINO[f.eggs[0]!.species].name} egg hatches in ${Math.ceil(Math.min(...f.eggs.map(g => g.left)))} seconds. Keep the fire safe`, at: f }; const nest = near(l(e => e.kind === "nest" && e.eggs.length > 0 && !DINO[e.species].boss)); if (sim.stats.tamed < 2 && nest) return { text: `Steal a ${DINO[nest.species].name} egg: send several hunters at the guard, then ${act} the nest`, at: nest }; if (!l(e => e.team === PLAYER && e.kind === "wall").length && sim.wave > 0) return { text: `Raiders will be back. Draw a wall around your camp (${cost("wall")} each)`, at: f }; const rest = near(l(e => e.kind === "nest" && e.eggs.length > 0 && !DINO[e.species].boss && !l(q => (q.kind === "dino" || q.kind === "baby") && q.team === PLAYER && q.species === e.species).length)); if (rest && mine("dino").length < 4) return { text: `Find new dinosaurs. ${DINO[rest.species].name}: ${DINO[rest.species].job}`, at: rest }; if (!l(e => e.team === PLAYER && e.kind === "farm").length && mine("gatherer").length > 1 && sim.t > 200) return { text: `Plant a farm (${cost("farm")}). It never runs out of food`, at: f }; const giant = near(l(e => e.kind === "nest" && e.eggs.length > 0 && !!DINO[e.species].boss)); if (sim.gone && giant) return { text: `Hunt a giant for its egg: ${DINO[giant.species].name}`, at: giant }; if (sim.gone) return { text: "The other tribe is gone. The land is yours", at: f }; return { text: "Raid the other tribe and put out their fire", at: sim.fire(ENEMY) };
}
let goalAt: Ent | undefined; $("goal").onclick = () => { if (goalAt) look(goalAt); };

// ---- small map
const base = document.createElement("canvas"); base.width = base.height = SIZE;
function mapBase() { const g = base.getContext("2d")!; for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) { g.fillStyle = sim.grid[j * SIZE + i] === 1 ? "#2f6670" : { valley: "#5a6a3c", plains: "#93824a", jungle: "#33573f" }[sim.land]; g.fillRect(i, j, 1, 1); } }
function drawMap() {
  const g = map.getContext("2d")!; g.imageSmoothingEnabled = false; g.drawImage(base, 0, 0, 144, 144); const dot = (e: Ent, c: string, s: number) => { g.fillStyle = "#140e0c"; g.fillRect(e.x * 2 - s / 2 - 1, e.z * 2 - s / 2 - 1, s + 2, s + 2); g.fillStyle = c; g.fillRect(e.x * 2 - s / 2, e.z * 2 - s / 2, s, s); };
  for (const e of sim.ents.values()) { if (e.kind === "tree") { g.fillStyle = "#33452a"; g.fillRect(e.x * 2 - 1, e.z * 2 - 1, 3, 3); } else if (e.kind === "rock") { g.fillStyle = "#a8a498"; g.fillRect(e.x * 2 - 1, e.z * 2 - 1, 3, 3); } else if (e.kind === "berry") { g.fillStyle = "#d8483f"; g.fillRect(e.x * 2 - 1, e.z * 2 - 1, 3, 3); } }
  for (const e of sim.ents.values()) if (e.kind === "nest" && e.eggs.length) dot(e, "#f4e6bc", 4); else if (isBuilding(e)) isWall(e) ? (g.fillStyle = e.team ? "#d8291a" : "#e8c890", e.kind === "gate" ? g.fillRect(e.x * 2 - (e.turn ? 1 : 3), e.z * 2 - (e.turn ? 3 : 1), e.turn ? 2 : 6, e.turn ? 6 : 2) : g.fillRect(e.x * 2 - 1, e.z * 2 - 1, 2, 2)) : dot(e, e.team ? "#d8291a" : "#f0a030", e.kind === "fire" ? 8 : 5); else if (isUnit(e) && (e.team !== WILD || e.kind === "baby")) dot(e, e.kind === "baby" ? "#ff9cae" : e.team ? "#ff5038" : "#ffe9a8", 2); if (goalAt && !view.calm && performance.now() % 900 < 450) { g.strokeStyle = "#fff"; g.lineWidth = 2; g.strokeRect(goalAt.x * 2 - 7, goalAt.z * 2 - 7, 14, 14); }
  const w = view.W / view.zoom * 2, h = view.H / view.zoom / Math.sin(.77) * 2; g.strokeStyle = "#ffe9a8"; g.lineWidth = 1; g.strokeRect(view.cx * 2 - w / 2 + .5, view.cz * 2 - h / 2 + .5, w, h);
}
const toMap = (e: PointerEvent) => { const r = map.getBoundingClientRect(); view.cx = (e.clientX - r.left) / r.width * SIZE; view.cz = (e.clientY - r.top) / r.height * SIZE; }; map.addEventListener("pointerdown", e => { map.setPointerCapture(e.pointerId); toMap(e); }); map.addEventListener("pointermove", e => { if (e.buttons) toMap(e); });

// ---- menus
let back: (() => void) | undefined, tuning = false; // where Esc goes, and whether the settings are open
function open(html: string, buttons: [string, () => void, boolean?][]) { back = undefined; tuning = false; menu.classList.remove("wide"); menu.innerHTML = html + `<div class="card"><div class="row"></div></div>`; const body = menu.querySelector("[data-body]"), card = menu.querySelector(".card")!; if (body) card.prepend(body); for (const [t, f, m] of buttons) { const b = document.createElement("button"); b.textContent = t; if (m) { b.className = "main"; b.autofocus = true; } b.onclick = f; card.querySelector(".row")!.append(b); } game.paused = true; if (!menu.open) menu.showModal(); }
const close = () => { menu.close(); (document.activeElement as HTMLElement | null)?.blur(); game.paused = false; tuning = false; }; menu.addEventListener("cancel", e => { e.preventDefault(); if (back) back(); else if (game.started && !sim.over) close(); });
const help = () => touch ? "<ul><li><b>Tap</b> Select, then give an order</li><li><b>Drag</b> Look around</li><li><b>Pinch</b> Zoom</li><li><b>Group</b> Select many people</li></ul>" : "<ul><li><b>Click or drag</b> Select your people</li><li><b>Right-click</b> Give an order</li><li><b>WASD or arrows</b> Look around</li><li><b>Scroll</b> Zoom</li><li><b>Space</b> Go to your tribe, normal zoom</li><li><b>Q</b> Open your bag</li></ul>";
function title() { open(`<img src="${logo}" width="1728" height="1020" alt="Bonefire"><div data-body><p>Gather, steal eggs from wild nests, tame dinosaurs, and put out the other tribe's fire. You start over if your fire goes out, or if you have no gatherer or no hunter left.</p>${help()}</div>`, kept ? [["Continue", resume, true], ["New world", () => sure(title, "Start a new world?", () => restart())], ["Settings", () => options(title)]] : [["Play", () => saved && savedAt === 0 ? sure(title, "Start a new world?", start) : start(), true], ["Settings", () => options(title)]]); }
/** Asks first, because the world you have now would be lost. */
function sure(from: () => void, ask: string, go: () => void) { open(`<div data-body><h2>${ask}</h2><p>The tribe you have now will be lost for good.</p></div>`, [["Keep my tribe", from, true], [ask.slice(0, -1), go]]); back = from; }
let warned = false, savedAt = 0;
function keep() { savedAt = performance.now(); if (!game.started || sim.over) return; if (!store(sim, { x: view.cx, z: view.cz, zoom: view.zoom }) && !warned) { warned = true; say("This browser cannot save your world", true); } }
function resume() { const c = kept!.cam; start(); select([]); Object.assign(view, { cx: c.x, cz: c.z, zoom: c.zoom }); }
function start() { kept = undefined; game.started = true; for (const id of ["top", "goal", "mapBox", "bar"]) $(id).hidden = false; close(); select(mine("gatherer")); mapBase(); }
const LAND = { valley: "green valley", plains: "dry plains", jungle: "deep jungle" }, WATER = { river: "one river", bends: "a winding river", streams: "two streams", lakes: "lakes" };
function pause() { keep(); open(`<div data-body><h2>Paused</h2>${help()}<p>${warned ? "This browser cannot save your world." : "Your world is saved on this device."}<br>World ${sim.seed}: ${LAND[sim.land]}, ${WATER[sim.water]}</p></div>`, [["Keep playing", close, true], ["Settings", () => options(pause)], ["Same world again", () => sure(pause, "Start this world again?", () => restart(sim.seed))], ["New world", () => sure(pause, "Start a new world?", () => restart())]]); }
function restart(s = 1 + (Math.random() * 99999 | 0)) { seed = s; sim = new Sim(seed); stopPlacing(); view.reset(sim); view.zoom = ZOOM; start(); keep(); }
function end() { forget(); const s = sim.stats, m = Math.floor(sim.t / 60), won = sim.over === "win"; play(won ? "win" : "lose"); open(`<div data-body><h2>${won ? "Their fire is out. You won!" : sim.why === "fire" ? "Your fire went out" : sim.why === "gatherers" ? "Your last gatherer died" : "Your last hunter died"}</h2><p>You played for ${m} minute${m === 1 ? "" : "s"}, brought home ${s.stolen} egg${s.stolen === 1 ? "" : "s"} and tamed ${s.tamed} dinosaur${s.tamed === 1 ? "" : "s"}.${won ? "" : sim.why === "fire" ? " Try keeping a few hunters near the fire." : sim.why === "gatherers" ? " Try having more children early." : " Try having more children before you fight."}</p></div>`, [["New world", () => restart(), true], ["Same world again", () => restart(sim.seed)]]); }
/** The bag: what you can plant, and the eggs you are waiting for. */
function bag() { if (!game.started || menu.open) return; if (placing) stopPlacing(); open(`<div data-body><h2>Your bag</h2></div>`, [["Close", close, true]]); back = close; menu.querySelector("[data-body]")!.append(bagPanel(sim, k => { close(); startPlanting(k); })); }
function family() {
  const t = familyTree(sim, who => { const e = sim.list(e => e.who === who)[0]; close(); if (e) { look(e); if (grown(e)) select([e]); } }), alive = sim.people.filter(p => !p.died).length;
  open(`<div data-body><h2>Your family</h2><p>${alive} alive, ${sim.people.length} in all. ${touch ? "Tap" : "Click"} someone to find them.${sim.people.filter(p => p.mum < 0).length > 2 ? " People with no line above them came from another tribe." : ""}</p></div>`, [["Close", close, true]]); back = close; menu.querySelector("[data-body]")!.append(t.box); menu.classList.add("wide"); t.draw();
}
function options(from: () => void) {
  const bar = (k: "sound" | "nature" | "music" | "scroll", name: string, min: number, max: number) => `<label for="${k}">${name}</label><input id="${k}" type="range" min="${min}" max="${max}" step="10"><output for="${k}"></output>`, box = (k: string, name: string) => `<label class="check"><span>${name}</span><input id="${k}" type="checkbox"></label>`;
  open(`<div data-body><h2>Settings</h2><div class="set">${bar("sound", "Sound effects", 0, 100)}${bar("nature", "Nature sounds", 0, 100)}${bar("music", "Music", 0, 100)}${bar("scroll", "Map speed", 50, 200)}</div>${box("shake", "Shake the screen on big hits")}${box("calm", "Less motion")}${document.fullscreenEnabled ? box("full", "Full screen") : ""}</div>`, [["Done", from, true]]); back = from; tuning = true;
  for (const k of ["sound", "nature", "music", "scroll"] as const) { const i = $<HTMLInputElement>(k), show = () => { i.nextElementSibling!.textContent = settings[k] ? `${settings[k]}%` : "Off"; i.style.setProperty("--at", `${(settings[k] - +i.min) / (+i.max - +i.min) * 100}%`); }; i.value = String(settings[k]); show(); i.oninput = () => { settings[k] = i.valueAsNumber; show(); save(); volume(); if (k === "sound") play("safe"); }; }
  for (const k of ["shake", "calm"] as const) { const i = $<HTMLInputElement>(k); i.checked = settings[k]; i.onchange = () => { settings[k] = i.checked; save(); }; }
  if (document.fullscreenEnabled) { const i = $<HTMLInputElement>("full"); i.checked = !!document.fullscreenElement; i.onchange = () => { (i.checked ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => { i.checked = !!document.fullscreenElement; }); }; }
}
$("menuBtn").onclick = pause; $("familyBtn").onclick = family; $("bagBtn").onclick = bag;
view.onWork = (w, x, z) => { if (w === "chop" || w === "mine" || w === "build" || w === "pick") play(w, x, z, .9); };
for (const t of ["pointerdown", "pointerup", "keydown"]) window.addEventListener(t, wake, true); window.addEventListener("click", e => { if ((e.target as Element).closest?.("button")) play("tap"); }, true);

// ---- the loop
let raided = false, prev = performance.now(), left = 0, slow = 0, ended = false;
function frame(now: number) {
  requestAnimationFrame(frame); const real = Math.min(.1, (now - prev) / 1000), dt = game.paused ? 0 : real * game.speed; game.fps += (1 / Math.max(.001, (now - prev) / 1000) - game.fps) * .05; prev = now;
  if (game.started && !menu.open) { const v = 16 * real * settings.scroll / 100, x = +(keys.has("d") || keys.has("arrowright")) - +(keys.has("a") || keys.has("arrowleft")), z = +(keys.has("s") || keys.has("arrowdown")) - +(keys.has("w") || keys.has("arrowup")); view.cx += x * v; view.cz += z * v; if (mouse.on) view.hover = view.pick(mouse.x, mouse.y)?.id ?? 0; }
  left = Math.min(left + dt, .5); while (left >= TICK) { left -= TICK; view.before(); if (game.peace) sim.nextRaid = 99; sim.step(); view.effects(); hear(sim.events); for (const e of sim.events) { if (e.t === "hit" && e.team === PLAYER && (e.kind === "gatherer" || e.kind === "hunter") && mine(e.kind).length === 1) say(`Your last ${e.kind} is in danger!`, true); if (e.text) say(e.text, e.t === "raid" || e.t === "hold" || e.text.startsWith("They")); if (e.t === "hatch" && e.team === PLAYER) say(DINO[e.species!].winter ? "A Dire wolf pup was born. It is already tame" : e.kind === "pen" ? `A baby ${DINO[e.species!].name} hatched. It is already tame` : `A wild baby ${DINO[e.species!].name} hatched. Tame it before it runs away!`); if (e.t === "tame" && e.team === PLAYER) say("Tamed! It will grow up near your pen"); if (e.t === "grow" && e.team === PLAYER) say(e.kind === "dino" ? `Your ${DINO[e.species!].name} grew up: ${DINO[e.species!].job}` : `${sim.people[e.who!]?.name} grew up and is a ${e.kind} now`); if (e.t === "die" && e.team === PLAYER) { const p = sim.people[e.who ?? -1]; if (p) say(`${p.name} died`, true); else if (e.kind === "dino") say(`Your ${DINO[e.species!].name} died`, true); } } sim.events = []; }
  for (const id of view.selected) if (!sim.get(id)) view.selected.delete(id); view.draw(left / TICK, dt || .0001); nature(game.started && (!game.paused || tuning), view.cx, view.cz, view.W / view.zoom / 2, view.night, sim.rain, sim.snow, [PLAYER, ENEMY].flatMap(t => sim.fire(t) ?? [])); music(true, game.started && !sim.over && raided, view.night);
  if (now - savedAt > 10000 && !game.paused) keep(); if (now - slow > 200) { slow = now; const home = sim.fire(PLAYER); raided = !!home && !sim.gone && sim.list(e => e.team === ENEMY && isUnit(e) && Math.hypot(e.x - home.x, e.z - home.z) < 20).length > 0; const r = sim.res[0]!; for (const k of ["food", "wood", "stone"] as const) $(k).textContent = String(Math.floor(r[k])); { const k = sim.sky === "sun" ? view.night > .5 ? "moon" : "sun" : sim.sky, s = $("sky"); if (s.dataset.now !== k) { s.dataset.now = k; s.replaceChildren(icon(k, 1), { sun: "Sunny", moon: "Clear night", rain: "Rain", snow: "Snow" }[k]!); } } $("pop").textContent = `${sim.pop(PLAYER)}/${sim.cap(PLAYER)}`; if (game.started) { const g = goal(); goalAt = g.at; if ($("goal").textContent !== g.text) { const at = g.at?.kind, t = document.createElement("span"); t.textContent = g.text; $("goal").replaceChildren(icon(at === "berry" ? "food" : at === "rock" ? "stone" : at === "pen" ? "yard" : at === "nest" || (at === "fire" && g.at!.team === PLAYER) ? "egg" : at === "fire" ? "fire" : "spear"), t); } const most = (f: (e: Ent) => number) => Math.max(0, ...sim.list(e => e.team === PLAYER).map(f)), done: Record<string, number> = { child: most(e => e.kind === "child" ? e.age / K.childGrow : 0), lay: most(e => e.kind === "baby" ? .5 + e.age / K.growTime / 2 : e.kind === "pen" && e.eggs.length ? .5 - e.eggs[0]!.left / K.hatchTime / 2 : 0) }; document.querySelectorAll<HTMLElement>(".load").forEach(l => l.style.width = `${Math.min(1, done[l.dataset.kind!] ?? 0) * 100}%`); drawMap(); bar(); } }
  if (sim.over && !ended) { ended = true; setTimeout(end, 900); } if (!sim.over) ended = false;
}
const dev = process.env.NODE_ENV !== "production"; if (!dev || !new URLSearchParams(location.search).has("assets")) {
  const art = new Image(); art.src = logo; // have the logo and font ready first, so the menu never jumps
  await Promise.race([Promise.allSettled([art.decode(), document.fonts.load('21px "Jersey 15"')]), new Promise(r => setTimeout(r, 2000))]); title(); requestAnimationFrame(frame);
}
if (process.env.NODE_ENV !== "production") import("./debug/debug.ts").then(m => m.default(game));
