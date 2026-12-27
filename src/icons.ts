// Painted figures for the buttons. Each one is a real game model, redrawn in cave paint.
import * as THREE from "three";
import type { View } from "./view.ts";
import { poseSnake, still } from "./rig.ts";

type Item = { model: string; x?: number; z?: number; turn?: number; size?: number; lie?: boolean; pose?: Record<string, number> };
type Icon = { of: Item[]; w: number; h: number; tall: number; natural?: boolean; mid?: number; draw?: (g: CanvasRenderingContext2D) => void };
const PAINT = [0x2a100a, 0x4e1c10, 0x7a2d15, 0x9a3f1c, 0xb85a2c, 0xe0a468];
const dots = (color: string, ...p: number[][]) => (g: CanvasRenderingContext2D) => { g.fillStyle = color; for (const [x, y, w, h] of p) g.fillRect(x!, y!, w!, h!); };
const LIST: Record<string, Icon> = {
  bag: { w: 26, h: 24, tall: 1, of: [], draw: g => { dots("#140b08", [6, 6, 14, 17], [4, 10, 18, 11], [8, 2, 10, 5])(g); dots("#8a5a34", [7, 8, 12, 14], [5, 11, 16, 9])(g); dots("#b07c4a", [7, 10, 5, 9], [9, 3, 8, 3])(g); dots("#6a4224", [16, 11, 4, 9], [9, 20, 9, 2])(g); dots("#e8d8b0", [7, 7, 12, 1], [12, 8, 2, 4])(g); } },
  oneEgg: { w: 26, h: 20, tall: 1.05, natural: true, of: [{ model: "egg", size: .9 }] },
  treeSeed: { w: 26, h: 20, tall: 1, of: [], draw: g => { dots("#140b08", [8, 3, 10, 15], [6, 6, 14, 9], [12, 0, 3, 4])(g); dots("#a86c34", [9, 9, 8, 7], [8, 9, 10, 4], [11, 16, 4, 1])(g); dots("#d09850", [9, 9, 3, 5])(g); dots("#5a4026", [7, 6, 12, 3], [9, 4, 8, 2], [13, 1, 1, 3])(g); dots("#8a6a40", [8, 6, 2, 1], [12, 6, 2, 1], [16, 6, 2, 1])(g); } },
  berrySeed: { w: 26, h: 20, tall: 1, of: [], draw: g => { for (const [x, y] of [[4, 6], [12, 3], [10, 11], [18, 9]] as const) { dots("#140b08", [x - 1, y, 6, 5], [x, y - 1, 4, 7])(g); dots("#c23040", [x, y, 4, 5])(g); dots("#f08080", [x, y, 2, 2])(g); } } },
  sun: { w: 16, h: 14, tall: 1, of: [], draw: g => { dots("#140b08", [4, 3, 8, 8], [5, 2, 6, 10], [7, 0, 2, 14], [1, 6, 14, 2])(g); dots("#ffc850", [5, 4, 6, 6], [6, 3, 4, 8], [7, 0, 2, 1], [7, 13, 2, 1], [1, 6, 1, 2], [14, 6, 1, 2], [2, 2, 2, 1], [12, 2, 2, 1], [2, 11, 2, 1], [12, 11, 2, 1])(g); dots("#fff0b0", [6, 4, 3, 3])(g); } },
  moon: { w: 16, h: 14, tall: 1, of: [], draw: g => { dots("#140b08", [4, 1, 8, 12], [3, 2, 10, 10])(g); dots("#e8e4d0", [5, 2, 4, 10], [4, 3, 3, 8], [7, 10, 5, 2])(g); } },
  rain: { w: 16, h: 14, tall: 1, of: [], draw: g => { dots("#140b08", [1, 3, 14, 6], [4, 1, 8, 8])(g); dots("#a8b8c4", [2, 4, 12, 4], [5, 2, 6, 3])(g); dots("#d4dee6", [5, 2, 4, 2], [3, 4, 3, 1])(g); dots("#78b4dc", [3, 10, 1, 3], [7, 10, 1, 4], [11, 10, 1, 3])(g); } },
  snow: { w: 16, h: 14, tall: 1, of: [], draw: g => { dots("#140b08", [1, 3, 14, 6], [4, 1, 8, 8])(g); dots("#a8b8c4", [2, 4, 12, 4], [5, 2, 6, 3])(g); dots("#d4dee6", [5, 2, 4, 2], [3, 4, 3, 1])(g); dots("#ffffff", [3, 10, 2, 2], [7, 12, 2, 2], [11, 10, 2, 2])(g); } },
  farm: { w: 40, h: 30, tall: 3.7, mid: .5, of: [{ model: "farm" }] }, field: { w: 26, h: 20, tall: 3.6, mid: .5, natural: true, of: [{ model: "farm" }] },
  boa: { w: 26, h: 20, tall: 4.2, mid: .5, natural: true, of: [{ model: "boa", turn: -.5, x: .1 }] }, wolf: { w: 26, h: 20, tall: 2.6, natural: true, of: [{ model: "wolf", turn: -.4 }] },
  child: { w: 40, h: 30, tall: 2.5, of: [{ model: "girl", x: -.75, turn: -.6, size: .72, pose: { armR: .9, armL: -.4, legL: .3, legR: -.3 } }, { model: "boy", x: .75, turn: -2.4, size: .78, pose: { armR: 1.1, armL: -.5, legL: -.35, legR: .35 } }] },
  lay: { w: 40, h: 30, tall: 1.05, of: [{ model: "egg", x: -.42, z: -.1, size: .85 }, { model: "egg", x: .38, size: 1.05 }] },
  hut: { w: 40, h: 30, tall: 3.9, of: [{ model: "hut" }] }, pen: { w: 40, h: 30, tall: 3.2, of: [{ model: "pen" }, { model: "baby", z: .2, turn: .3, x: -.1 }] },
  wall: { w: 40, h: 30, tall: 2.9, of: [-1, 0, 1].map(x => ({ model: "wall", x: x * 1.02 })) }, gate: { w: 40, h: 30, tall: 3.9, of: [{ model: "gate" }] },
  remove: { w: 40, h: 30, tall: 1, of: [], draw: g => { for (let i = 0; i < 18; i++) dots("#7a2d15", [11 + i, 6 + i, 3, 2], [28 - i, 6 + i, 3, 2])(g); } },
  fighters: { w: 40, h: 30, tall: 3.9, of: [{ model: "raptor", turn: -.15, pose: { legL: .5, legR: -.5 }, z: -.5, size: .8 }, { model: "hunter", x: -1.35, z: 1.1, turn: -.3, size: .85, pose: { legL: .4, legR: -.4 } }] },
  idle: { w: 40, h: 30, tall: 2.6, of: [{ model: "gatherer", lie: true, x: 1.15 }], draw: dots("#4e1c10", [8, 3, 5, 1], [11, 4, 1, 1], [10, 5, 1, 1], [9, 6, 1, 1], [8, 7, 5, 1], [16, 8, 4, 1], [18, 9, 1, 1], [17, 10, 1, 1], [16, 11, 4, 1]) },
  box: { w: 40, h: 30, tall: 2.7, of: [{ model: "hunter", x: -.7, turn: -1.2, pose: { armL: .3, legL: .3, legR: -.2 } }, { model: "gatherer", x: .7, turn: -1.9, pose: { armR: .5, legL: -.3, legR: .3 } }], draw: dots("#7a2d15", ...[4, 34].flatMap(x => [2, 27].map(y => [x === 4 ? 4 : 30, y, 6, 1])), ...[4, 35].flatMap(x => [2, 23].map(y => [x, y, 1, 5]))) },
  raptor: { w: 26, h: 20, tall: 3.6, natural: true, of: [{ model: "raptor", turn: -.2 }] }, fire: { w: 26, h: 20, tall: 2.6, natural: true, of: [{ model: "fire" }], draw: dots("#f08a2c", [11, 5, 4, 7], [10, 8, 6, 4], [12, 2, 2, 4]) },
  ...Object.fromEntries((Object.entries({ trike: 3.6, galli: 3.7, para: 4.1, anky: 3.6, theri: 4.6, ptera: 4.4, rex: 5.4 })).map(([m, tall]) => [m, { w: 26, h: 20, tall, mid: m === "ptera" ? 0 : undefined, natural: true, of: [{ model: m, turn: -.35, x: m === "para" || m === "rex" ? .4 : m === "anky" ? .3 : 0 }] }])),
  man: { w: 18, h: 18, tall: .95, mid: 1.72, natural: true, of: [{ model: "hunter", turn: -.9 }] },
  person: { w: 18, h: 18, tall: .95, mid: 1.72, natural: true, of: [{ model: "gatherer", turn: -.9 }] }, spear: { w: 18, h: 18, tall: 1, natural: true, of: [], draw: g => { for (let i = 0; i < 11; i++) dots("#140b08", [i, 14 - i, 4, 4])(g); dots("#140b08", [9, 2, 7, 7], [12, 0, 6, 6])(g); for (let i = 0; i < 11; i++) dots(i % 5 === 4 ? "#5e3c22" : "#a87a48", [i + 1, 15 - i, 2, 2])(g); dots("#c8432a", [9, 6, 3, 3])(g); dots("#cfc8b4", [11, 3, 4, 4], [13, 1, 4, 4])(g); dots("#f6efd8", [13, 1, 3, 2], [11, 3, 2, 2])(g); } },
  home: { w: 26, h: 20, tall: 3.9, natural: true, of: [{ model: "hut" }] }, yard: { w: 26, h: 20, tall: 3.2, natural: true, of: [{ model: "pen" }] },
  food: { w: 16, h: 14, tall: 1.5, mid: .5, natural: true, of: [{ model: "berry" }] }, stone: { w: 16, h: 14, tall: 1.75, mid: .5, natural: true, of: [{ model: "rock0", x: -.1, size: .8 }] }, egg: { w: 18, h: 18, tall: .95, natural: true, of: [{ model: "egg" }] },
  wood: { w: 16, h: 15, tall: 1, natural: true, of: [], draw: g => { for (const [x, y] of [[1, 8], [6, 9], [3, 3]] as const) { dots("#140b08", [x, y, 9, 6])(g); dots("#7a5230", [x + 1, y + 1, 7, 4])(g); dots("#94683e", [x + 4, y + 1, 4, 1], [x + 5, y + 3, 3, 1])(g); dots("#d8a868", [x + 1, y + 1, 3, 4])(g); dots("#8a5a34", [x + 2, y + 2, 1, 2])(g); } } },
};
export const icons: Record<string, { url: string; w: number; h: number }> = {};
export function icon(name: string, scale = 2) { const i = document.createElement("img"), d = icons[name]; i.alt = ""; if (d) { i.src = d.url; i.width = d.w * scale; i.height = d.h * scale; } i.className = "ico"; i.draggable = false; return i; }

export function paintIcons(view: View) {
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(), sun = new THREE.DirectionalLight(0xfff0dc, 3.6), gl = view.gl; sun.position.set(-5, 8, 7); scene.add(sun, new THREE.HemisphereLight(0xd6dce0, 0x6a6046, 1.7));
  for (const [name, ic] of Object.entries(LIST)) {
    const { w, h } = ic, S = 3, rt = new THREE.WebGLRenderTarget(w * S, h * S), px = new Uint8Array(w * h * S * S * 4), group = new THREE.Group(); rt.texture.colorSpace = THREE.SRGBColorSpace;
    for (const o of ic.of) { const m = view.make(o.model); m.root.position.set(o.x ?? 0, 0, o.z ?? 0); m.root.rotation.y = o.turn ?? 0; m.root.scale.multiplyScalar(o.size ?? 1); if (o.lie) { m.root.rotation.set(0, 0, Math.PI / 2); m.root.position.y = .3; } for (const [k, v] of Object.entries(o.pose ?? {})) if (m.parts[k]) m.parts[k]!.rotation.z = v; if (o.model === "boa") poseSnake(m.parts, still(1)); group.add(m.root); }
    scene.add(group); const H = ic.tall / 2, W = H * w / h; Object.assign(cam, { left: -W, right: W, top: H, bottom: -H, near: .1, far: 50 }); cam.updateProjectionMatrix(); const mid = ic.mid ?? H * .92; cam.position.set(0, mid + 6, 20); cam.lookAt(0, mid, 0);
    gl.setRenderTarget(rt); gl.setClearColor(0, 0); gl.clear(); gl.render(scene, cam); gl.readRenderTargetPixels(rt, 0, 0, w * S, h * S, px); gl.setRenderTarget(null); scene.remove(group); rt.dispose();
    // shrink to real pixels, then swap the colors for pigment
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const g = cv.getContext("2d")!, im = g.createImageData(w, h), sol = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && im.data[(y * w + x) * 4 + 3]! > 0, lum: number[] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let r = 0, gg = 0, b = 0, n = 0; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = (((h - 1 - y) * S + j) * w * S + x * S + i) * 4; if (px[k + 3]! > 100) { r += px[k]!; gg += px[k + 1]!; b += px[k + 2]!; n++; } } const k = (y * w + x) * 4; if (n < 3) continue; im.data.set([r / n, gg / n, b / n, 255], k); lum.push((r * .3 + gg * .59 + b * .11) / n); }
    lum.sort((a, b) => a - b); const lo = lum[lum.length * .05 | 0] ?? 0, hi = lum[lum.length * .97 | 0] ?? 255;
    for (let i = 0; i < w * h; i++) { const k = i * 4, d = im.data; if (!d[k + 3]) continue; if (ic.natural) { for (let c = 0; c < 3; c++) d[k + c] = Math.min(255, d[k + c]! * 1.15); continue; } const l = (d[k]! * .3 + d[k + 1]! * .59 + d[k + 2]! * .11 - lo) / (hi - lo), q = PAINT[Math.max(0, Math.min(5, l * 5.4 + ((i % w + (i / w | 0)) % 2 - .5) * .5 | 0))]!; d[k] = q >> 16; d[k + 1] = q >> 8 & 255; d[k + 2] = q & 255; }
    const line: number[] = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!sol(x, y) && (sol(x - 1, y) || sol(x + 1, y) || sol(x, y - 1) || sol(x, y + 1))) line.push((y * w + x) * 4); for (const k of line) im.data.set(ic.natural ? [20, 11, 8, 255] : [42, 16, 10, 255], k);
    g.putImageData(im, 0, 0); ic.draw?.(g); icons[name] = { url: cv.toDataURL(), w, h };
  }
}
