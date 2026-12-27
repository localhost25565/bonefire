// Every model is made from code: soft tubes ("lofts") plus small cards for leaves, hair and feathers.
import * as THREE from "three";

type V = [number, number, number];
type ColorFn = (t: number, a: number, p: THREE.Vector3) => THREE.Color;
let seed = 11;
const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const rr = (a: number, b: number) => a + R() * (b - a);
const pick = <T,>(a: T[]) => a[(R() * a.length) | 0]!;
const C = (c: number) => new THREE.Color(c);
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const P = Array.from({ length: 4096 }, R);
const h2 = (x: number, y: number) => P[((x * 73 + y * 179) % 4096 + 4096) % 4096]!;
const vn = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), s = (t: number) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; };
export const noise = (x: number, y: number) => vn(x, y) * .5 + vn(x * 2.1, y * 2.1) * .28 + vn(x * 4.3, y * 4.3) * .22;

export const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
/** Leaves and feathers are flat cards, so both sides should catch light the way the whole shape does. */
export const twoSided = (m: THREE.Material) => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;"); }; return m; };
twoSided(material);

class Geo {
  p: number[] = []; n: number[] = []; c: number[] = []; i: number[] = [];
  si: number[] = []; sw: number[] = []; b: number[] = [];
  /** Which bone a point follows: [first, second, how much of the second]. */
  skin?: (p: THREE.Vector3) => [number, number, number];
  /** When a piece appears while building, from 0 to 1. */
  born: number | ((p: THREE.Vector3) => number) = -1;
  loft(k: number[][], col: number | ColorFn, { up = [0, 1, 0] as V, n = 10, s = 4, bump = .02 } = {}) {
    const cv = new THREE.CatmullRomCurve3(k.map(q => V3(q[0], q[1], q[2])), false, "centripetal"), L = (k.length - 1) * s, u3 = V3(...up), o = rr(0, 90), b0 = this.p.length / 3;
    const cf: ColorFn = typeof col === "function" ? col : (_t, _a, q) => C(col).multiplyScalar(.75 + noise(q.x * 8 + 3, q.y * 8 + q.z * 7) * .5);
    const lerp = (i: number, f: number, j: number) => { const a = k[Math.max(0, i - 1)]![j]!, b = k[i]![j]!, d = k[Math.min(k.length - 1, i + 1)]![j]!, e = k[Math.min(k.length - 1, i + 2)]![j]!; return Math.max(.002, .5 * (2 * b + (d - a) * f + (2 * a - 5 * b + 4 * d - e) * f * f + (3 * b - a - 3 * d + e) * f * f * f)); };
    const at = (t: number, a: number) => { const q = cv.getPoint(t), T = cv.getTangent(t), S = V3().crossVectors(T, u3).normalize(), U = V3().crossVectors(S, T), x = Math.min(.9999, t) * (k.length - 1), ii = x | 0, w = lerp(ii, x - ii, 3), h = lerp(ii, x - ii, 4); return { p: q.addScaledVector(S, Math.sin(a) * w).addScaledVector(U, Math.cos(a) * h), n: S.multiplyScalar(Math.sin(a) / Math.max(w, .01)).addScaledVector(U, Math.cos(a) / Math.max(h, .01)).normalize(), t: T }; };
    for (let i = 0; i <= L; i++) for (let j = 0; j < n; j++) { const a = j / n * Math.PI * 2, v = at(i / L, a), q = v.p.addScaledVector(v.n, (noise(a * 2 + o, i * .9) - .5) * bump * 2), c = cf(i / L, a > Math.PI ? 2 * Math.PI - a : a, q); this.vert(q, v.n, c); }
    for (let i = 0; i < L; i++) for (let j = 0; j < n; j++) { const a = b0 + i * n + j, b = b0 + i * n + (j + 1) % n; this.i.push(a, a + n, b, b, a + n, b + n); }
    for (const r of [0, L]) for (let j = 1; j < n - 1; j++) this.i.push(b0 + r * n, b0 + r * n + j, b0 + r * n + j + 1);
    return at;
  }
  vert(q: THREE.Vector3, n: THREE.Vector3, c: THREE.Color) { this.p.push(q.x, q.y, q.z); this.b.push(typeof this.born === "number" ? this.born : this.born(q)); if (this.skin) { const [a, b, w] = this.skin(q); this.si.push(a, b, 0, 0); this.sw.push(1 - w, w, 0, 0); } this.n.push(n.x, n.y, n.z); this.c.push(c.r, c.g, c.b); }
  stick(a: V, b: V, r0: number, r1: number, col: number, n = 6) { const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); this.loft([[...a, r0, r0], [...b, r1, r1]], col, { up: Math.abs(b[1] - a[1]) > .7 * d ? [1, 0, .01] : [0, 1, 0], n, s: 2, bump: 0 }); }
  blob(x: number, y: number, z: number, a: number, b: number, c: number, col: number, n = 8) { this.loft([[x - a, y, z, .01, .01], [x - a * .7, y, z, c * .72, b * .72], [x, y, z, c, b], [x + a * .7, y, z, c * .72, b * .72], [x + a, y, z, .01, .01]], col, { n, s: 1, bump: 0 }); }
  /** A flat card: leaf, feather or tuft of hair. d = the way it points, n = the way it faces. */
  card(p: THREE.Vector3, d: THREE.Vector3, n: THREE.Vector3, w: number, l: number, col: THREE.Color | number) {
    const c = typeof col === "number" ? C(col) : col, X = V3().crossVectors(d, n).normalize(), b = this.p.length / 3;
    for (const [x, y] of [[-.35, 0], [.35, 0], [-.5, .55], [.5, .55], [0, 1]] as const) this.vert(p.clone().addScaledVector(X, x * w).addScaledVector(d, y * l), n, c); this.i.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4);
  }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3)); if (this.si.length) { g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(this.sw, 4)); } if (this.b.some(v => v >= 0)) g.setAttribute("born", new THREE.Float32BufferAttribute(this.b, 1)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}

export type Part = { name: string; geo: THREE.BufferGeometry; at: V };
type Bone = [name: string, parent: number, at: V];
export type Model = { parts: Part[]; scale: number; bones?: Bone[] };
/** Puts a model together, ready to add to a scene. Bodies with joints get their bones back by name. */
export function assemble(m: Model) {
  const root = new THREE.Group(), parts: Record<string, THREE.Object3D> = {};
  if (m.bones) {
    const list = m.bones.map(([name, up, at]) => { const b = new THREE.Bone(), o = up < 0 ? [0, 0, 0] : m.bones![up]![2]; b.position.set(at[0] - o[0]!, at[1] - o[1]!, at[2] - o[2]!); parts[name] = b; return b; }); m.bones.forEach(([, up], i) => (up < 0 ? root : list[up]!).add(list[i]!)); root.updateMatrixWorld(true);
    const mesh = new THREE.SkinnedMesh(m.parts[0]!.geo, material); mesh.boundingSphere = m.parts[0]!.geo.boundingSphere!.clone(); mesh.boundingSphere.radius *= 1.4; mesh.castShadow = mesh.receiveShadow = true; root.add(mesh); mesh.bind(new THREE.Skeleton(list), new THREE.Matrix4()); parts.mesh = mesh;
  } else for (const p of m.parts) { const q = new THREE.Mesh(p.geo, material); q.position.set(...p.at); q.castShadow = q.receiveShadow = true; root.add(q); parts[p.name] = q; }
  root.scale.setScalar(m.scale); return { root, parts };
}
const ramp = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Follow a chain of bones along one direction, bending softly at each joint. */
const chain = (x: number, first: number, ...j: [at: number, soft: number, bone: number][]): [number, number, number] => { let now = first; for (const [at, w, b] of j) { if (x < at - w) return [now, now, 0]; if (x < at + w) return [now, b, ramp(at - w, at + w, x)]; now = b; } return [now, now, 0]; };

/** Lets a building appear piece by piece: each piece drops into place when its turn comes. */
export function buildable(calm: boolean) {
  const p = { value: 0 }, patch = <T extends THREE.Material>(m: T, plain: boolean) => { m.onBeforeCompile = s => { s.uniforms.uP = p; s.vertexShader = "attribute float born; varying float vBorn; uniform float uP;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>\nvBorn = born; float fall = 1. - clamp((uP - born) / .05, 0., 1.); transformed.y += fall * fall * ${calm ? "0." : ".9"};`); s.fragmentShader = "varying float vBorn; uniform float uP;\n" + s.fragmentShader.replace("void main() {", "void main() { if (vBorn > uP) discard;"); if (plain) s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;"); }; m.customProgramCacheKey = () => "build" + plain + calm; return m; };
  return { p, paint: patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), true), shade: patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), false) };
}
const one = (g: Geo, scale = 1): Model => ({ parts: [{ name: "body", geo: g.build(), at: [0, 0, 0] }], scale });

// ---- people. They face +x and are 1.75 tall.
function person(fur: number, hair: number, skin: number, item: "spear" | "none" | "bare", paint = 0, woman = false): Model {
  const up = { up: [1, 0, 0] as V }, S: ColorFn = (_t, _a, q) => C(skin).multiplyScalar(.8 + noise(q.x * 13 + 2, q.y * 13 + q.z * 9) * .5), F: ColorFn = (_t, _a, q) => C(fur).multiplyScalar(.55 + noise(q.x * 20, q.y * 9 + q.z * 22)), b = new Geo(), spear = item === "spear", elbow = (k: number): V => k > 0 && spear ? [.06, 1.13, .27] : [-.02, 1.12, k * .27];
  const bones: Bone[] = [["hips", -1, [0, .95, 0]], ["body", 0, [0, 1.05, 0]], ["head", 1, [.02, 1.52, 0]], ["legL", 0, [0, .9, -.09]], ["shinL", 3, [.04, .48, -.09]], ["legR", 0, [0, .9, .09]], ["shinR", 5, [.04, .48, .09]], ["armL", 1, [0, 1.4, -.19]], ["foreL", 7, elbow(-1)], ["armR", 1, [0, 1.4, .19]], ["foreR", 9, elbow(1)]]; bones.push(spear ? ["spear", 10, [.3, 1.12, .25]] : ["axe", 10, [.16, .92, .25]]);
  b.skin = v => v.y < .86 ? [0, v.z > 0 ? 5 : 3, .7 * ramp(.86, .62, v.y) * Math.min(1, Math.abs(v.z) / .08)] : chain(v.y, 0, [1.08, .12, 1], [1.52, .04, 2]);
  const sh = woman ? .155 : .2, hip = woman ? .178 : .17; b.loft([[0, .86, 0, .15, .11], [.02, 1.24, 0, sh * .92, .13], [.01, 1.38, 0, sh, .11], [.02, 1.5, 0, .06, .06], [.025, 1.58, 0, .055, .055]], S, { ...up, n: 10 });
  b.loft(woman ? [[0, .5, 0, .215, .19], [0, .9, 0, hip, .14], [.005, 1.1, 0, .135, .115], [.03, 1.27, 0, .165, .15], [.015, 1.38, 0, .15, .12]] : [[0, .6, 0, .2, .18], [0, .95, 0, .17, .135], [.02, 1.3, .015, .2, .145]], F, { ...up, n: 12, bump: .06 });
  for (let i = 0; i < 40; i++) { const a = R() * 6.28; b.card(V3(Math.cos(a) * .17, woman ? .57 : .68, Math.sin(a) * .19), V3(0, -1, 0), V3(Math.cos(a), .2, Math.sin(a)), .06, rr(.08, .16), C(fur).multiplyScalar(rr(.6, 1.2))); }
  for (let i = 0; i < 44; i++) { const a = R() * 6.28; b.card(V3(Math.cos(a) * .12, rr(1.36, 1.46), Math.sin(a) * .18), V3(Math.cos(a) * .5, -1, Math.sin(a) * .6).normalize(), V3(Math.cos(a), .6, Math.sin(a)).normalize(), .07, rr(.08, .15), C(fur).lerp(C(0xb09870), rr(.15, .4))); }
  if (woman) { b.loft([[0, 1.07, 0, .148, .128], [0, 1.12, 0, .146, .126]], 0x4a2c1a, { ...up, n: 10, s: 1, bump: 0 }); for (let i = 0; i < 9; i++) { const a = -1.3 + i / 8 * 2.6; b.blob(.03 + Math.cos(a) * .115, 1.43 - Math.cos(a) * .05, Math.sin(a) * .1, .018, .022, .018, i % 2 ? 0xe8dcc0 : 0xb8502c, 5); } }
  b.skin = () => [2, 2, 0]; b.loft([[.03, 1.54, 0, .05, .055], [.04, 1.63, 0, .074, .09], [.02, 1.74, 0, .078, .095], [.01, 1.81, 0, .02, .02]], S, { ...up, n: 10, s: 3, bump: 0 }); b.blob(.135, 1.665, 0, .025, .03, .018, skin, 6);
  if (paint) b.stick([.118, 1.69, -.07], [.118, 1.69, .07], .022, .022, paint);
  for (let i = 0; i < 90; i++) { const a = rr(.95, 5.33), y = rr(1.62, 1.84), r = y > 1.76 ? .06 : .095; b.card(V3(.005 + Math.cos(a) * r, y, Math.sin(a) * r), V3(Math.cos(a) * .25, -1, Math.sin(a) * .25).normalize(), V3(Math.cos(a), .5, Math.sin(a)).normalize(), .055, rr(.1, .2), C(hair).multiplyScalar(rr(.7, 1.7))); }
  if (woman) { for (let i = 0; i < 80; i++) { const y = rr(1.18, 1.66), z = rr(-.095, .095) * (.55 + (y - 1.1)); b.card(V3(-.1 - (1.66 - y) * .13, y, z), V3(-.12, -1, z).normalize(), V3(-1, .3, z * 4).normalize(), .06, rr(.12, .2), C(hair).multiplyScalar(rr(.7, 1.6))); } b.stick([.105, 1.735, -.06], [.105, 1.735, .06], .016, .016, 0xb8502c, 5); }
  else for (let i = 0; i < 22; i++) { const a = rr(-1, 1); b.card(V3(.03 + Math.cos(a) * .088, 1.63, Math.sin(a) * .075), V3(.15, -1, 0).normalize(), V3(Math.cos(a), .2, Math.sin(a)), .04, rr(.06, .13), C(hair).multiplyScalar(rr(.8, 1.7))); }
  for (const k of [-1, 1]) {
    const l = b, T = k < 0 ? 3 : 5, A = k < 0 ? 7 : 9; b.skin = v => v.y > .82 ? [T, 0, .5 * ramp(.82, .95, v.y)] : chain(-v.y, T, [-.48, .07, T + 1]); l.loft([[0, .92, k * .09, .09, .1], [.03, .7, k * .095, .08, .09], [.04, .48, k * .09, .055, .06], [-.02, .32, k * .09, .058, .068], [-.03, .08, k * .09, .04, .045]], S, { ...up, n: 8, s: 3 }); l.loft([[-.02, .32, k * .09, .07, .08], [-.03, .12, k * .09, .058, .06]], F, { ...up, n: 8, s: 2 }); l.loft([[-.09, .04, k * .09, .035, .035], [.05, .04, k * .095, .05, .038], [.17, .025, k * .1, .035, .02]], 0x3c2c20, { n: 7, s: 2 });
    const e = elbow(k), h: V = k > 0 && spear ? [.28, 1.12, .25] : [.14, .92, k * .24], a = b, D = V3(h[0], h[1], h[2]).sub(V3(0, 1.4, k * .19)).normalize(), E = V3(...e); b.skin = v => chain(v.clone().sub(E).dot(D), A, [0, .06, A + 1]);
    a.loft([[0, 1.4, k * (woman ? .165 : .19), woman ? .048 : .06, woman ? .052 : .065], [...e, woman ? .038 : .045, woman ? .04 : .048], [...h, .03, .032]], S, { up: [1, 0, .05], n: 8, s: 3 }); a.blob(h[0] + .02, h[1], h[2], .05, .045, .04, skin, 6);
    if (k > 0 && item === "none") { b.skin = () => [11, 11, 0]; a.stick([.0, .9, .25], [.62, 1.0, .25], .024, .02, 0x5e452c); a.loft([[.5, .84, .25, .05, .04], [.56, 1.0, .25, .06, .075], [.58, 1.14, .25, .045, .05]], 0x8f8b80, { ...up, n: 6, s: 2, bump: 0 }); }
    if (k > 0 && spear) { b.skin = () => [11, 11, 0]; a.stick([.3, .15, .25], [.3, 2.1, .25], .02, .018, 0x5e452c); a.loft([[.3, 2.06, .25, .016, .03], [.3, 2.16, .25, .014, .05], [.3, 2.4, .25, .003, .004]], 0xa8a498, { ...up, n: 5, s: 2, bump: 0 }); }
  }
  return { parts: [{ name: "mesh", geo: b.build(), at: [0, 0, 0] }], bones, scale: woman ? 1.09 : 1.15 };
}

// ---- Utahraptor: long, low and feathered
function raptor(base: number, dark: number, belly: number, crest: number, band = 0): Model {
  const g = new Geo(), B = C(base), D = C(dark), Y = C(belly), K = C(crest);
  const bones: Bone[] = [["hips", -1, [0, 1.2, 0]], ["body", 0, [.15, 1.2, 0]], ["neck", 1, [.66, 1.32, 0]], ["head", 2, [1.08, 1.92, 0]], ["tail1", 0, [-.6, 1.2, 0]], ["tail2", 4, [-1.5, 1.22, 0]], ["legL", 0, [0, 1.12, -.2]], ["shinL", 6, [.18, .72, -.23]], ["footL", 7, [-.16, .38, -.22]], ["legR", 0, [0, 1.12, .2]], ["shinR", 9, [.18, .72, .23]], ["footR", 10, [-.16, .38, .22]], ["wingL", 1, [.5, 1.14, -.26]], ["wingR", 1, [.5, 1.14, .26]]];
  const spine: Geo["skin"] = v => chain(v.x, 5, [-1.5, .4, 4], [-.6, .3, 0], [.15, .25, 1], [.68, .14, 2], [1.06, .08, 3]); g.skin = spine;
  const und: ColorFn = (_t, a, q) => B.clone().lerp(D, .4).lerp(Y, a > 1.9 ? .6 : 0).multiplyScalar(.65 + noise(q.x * 9, q.y * 9 + q.z * 7) * .4);
  const fk = (a: number, q: THREE.Vector3) => { const bar = Math.sin(q.x * 11 + noise(q.x * 3, q.z * 4) * 5) > .4, c = B.clone(); if (a > 1.95) c.copy(Y); else if (a > 1.5) c.lerp(Y, .4); else if (a < .75) c.lerp(D, .55); if (bar && a < 1.75) c.lerp(D, .85); return c.multiplyScalar(rr(.75, 1.25)); };
  const s = g.loft([[-3, 1.36, 0, .02, .02], [-2.2, 1.28, 0, .06, .065], [-1.4, 1.22, 0, .11, .14], [-.72, 1.2, 0, .21, .28], [-.15, 1.19, 0, .28, .37], [.34, 1.15, 0, .28, .39], [.66, 1.3, 0, .21, .31], [.86, 1.57, 0, .15, .21], [1, 1.82, 0, .125, .16], [1.16, 1.95, 0, .1, .12]], und, { n: 12, s: 4 });
  for (let i = 0; i < 520; i++) { const t = .15 + Math.pow(R(), .85) * .85, a = R() * 6.283, o = s(t, a), aa = a > Math.PI ? 6.283 - a : a; g.card(o.p, o.t.multiplyScalar(-1).addScaledVector(o.n, .22).add(V3(0, aa > 1.1 ? -.18 : 0, 0)).normalize(), o.n, t > .68 ? .09 : .12, rr(.17, .28) * (t < .4 ? .8 : 1), fk(aa, o.p)); }
  // skull: narrow snout, heavy brow, closed jaw
  g.skin = () => [3, 3, 0]; g.loft([[1.03, 1.93, 0, .09, .1], [1.17, 1.95, 0, .115, .125], [1.3, 1.955, 0, .1, .11], [1.45, 1.925, 0, .062, .085], [1.62, 1.9, 0, .046, .066], [1.76, 1.88, 0, .03, .05], [1.82, 1.87, 0, .006, .01]], (_t, a, q) => q.x < 1.38 ? B.clone().lerp(D, a < 1 ? .5 : .15) : C(0x5a5046).lerp(C(0x241e19), a < 1.2 ? .8 : .1), { n: 10, s: 3, bump: 0 });
  g.stick([1.28, 1.885, .088], [1.78, 1.86, .032], .008, .006, 0x120d0a, 4); g.stick([1.28, 1.885, -.088], [1.78, 1.86, -.032], .008, .006, 0x120d0a, 4);
  for (const k of [-1, 1]) { g.blob(1.3, 1.985, k * .088, .032, .032, .022, 0xe09a2c, 6); g.blob(1.312, 1.985, k * .102, .013, .024, .012, 0x050303, 5); g.stick([1.23, 2.03, k * .085], [1.4, 1.995, k * .072], .02, .012, dark, 5); }
  for (let i = 0; i < 26; i++) { const u = R(); g.card(V3(1.16 - u * .3, 2.05 - u * u * .2, rr(-.05, .05)), V3(-1, .45 - u * .3, 0).normalize(), V3(0, .4, pick([-1, 1])).normalize(), .07, rr(.14, .24), K.clone().multiplyScalar(rr(.8, 1.35))); }
  g.skin = spine; if (band) for (let i = 0; i < 2; i++) g.loft([[.80 + i * .07, 1.48 + i * .1, 0, .2 - i * .02, .25 - i * .02], [.83 + i * .07, 1.53 + i * .1, 0, .2 - i * .02, .25 - i * .02]], band, { n: 10, s: 1, bump: 0 });
  for (const k of [-1, 1]) { // folded wings and tail fan
    g.skin = () => [k < 0 ? 12 : 13, 1, 0]; for (let L = 0; L < 2; L++) for (let i = 0; i < 13; i++) { const t = i / 12; g.card(V3(.2 + .43 * t, 1.0 - t * .08 + L * .1, k * (.335 + L * .01)), V3(-1, -.24 - t * .3, k * .1).normalize(), V3(0, .3, k).normalize(), .13, (L ? .26 : .5 + t * .3), (L ? K.clone().lerp(B, .5) : i % 4 < 2 ? D.clone() : B.clone().lerp(D, .35)).multiplyScalar(rr(.85, 1.25))); }
    g.loft([[.5, 1.12, k * .25, .08, .09], [.2, .98, k * .33, .055, .06], [.66, .86, k * .3, .03, .03]], und, { n: 7, s: 3 });
    g.skin = spine; for (let i = 0; i < 13; i++) { const t = i / 12; g.card(V3(-1.75 - t * 1.25, 1.26 + t * .11, k * .03), V3(-1, -.03, k * (.62 - t * .42)).normalize(), V3(0, 1, 0), .15, .38 + Math.sin(t * 2.6) * .2, (i % 4 < 2 ? D.clone() : B.clone().lerp(Y, .15)).multiplyScalar(rr(.85, 1.15))); }
  }
  for (const k of [-1, 1]) {
    const T = k < 0 ? 6 : 9, l = g; g.skin = v => v.y > 1.0 ? [T, 0, .75 * ramp(1.0, 1.35, v.y)] : chain(-v.y, T, [-.72, .09, T + 1], [-.38, .06, T + 2]); const th = l.loft([[-.1, 1.2, k * .16, .14, .25], [.06, .98, k * .22, .16, .24], [.2, .72, k * .23, .1, .14], [.02, .52, k * .23, .06, .07]], und, { up: [1, 0, 0], n: 9, s: 3 });
    for (let i = 0; i < 60; i++) { const o = th(R() * .95, R() * 6.283); l.card(o.p, V3(-.35, -1, k * .12).normalize(), o.n, .1, rr(.14, .24), B.clone().lerp(Math.sin(o.p.y * 22) > .4 ? D : Y, .35).multiplyScalar(rr(.7, 1.15))); }
    l.loft([[.02, .54, k * .23, .055, .065], [-.16, .38, k * .22, .042, .046], [-.08, .16, k * .22, .036, .04], [.02, .05, k * .22, .042, .036]], 0x4a4238, { up: [1, 0, 0], n: 7, s: 2 });
    for (const a of [.0, .5]) l.stick([.02, .05, k * .22], [.32, .02, k * (.2 + a * .24)], .034, .012, 0x3a332b, 5); l.loft([[.06, .1, k * .16, .024, .024], [.2, .2, k * .15, .02, .024], [.28, .08, k * .15, .004, .004]], 0x0e0b0a, { n: 5, s: 2, bump: 0 });
  }
  return { parts: [{ name: "mesh", geo: g.build(), at: [0, 0, 0] }], bones, scale: 1.12 };
}

// ---- plants and rocks
const leaf = (l: number) => l > .55 ? pick([0x87904a, 0x748044]) : l > .15 ? pick([0x55683a, 0x627440]) : l > -.25 ? pick([0x3b5030, 0x455a34]) : pick([0x263823, 0x1f2e1f]);
const bark = (g: Geo, k: number[][], c: number) => g.loft(k, (_t, a, q) => C(c).multiplyScalar(.55 + noise(a * 5, q.y * 2.4) * .95), { up: [1, 0, 0], n: 7, s: 3, bump: .04 });
function tree(): Model {
  const g = new Geo(), T: number[][] = [[0, 4.0, 0, .85]]; bark(g, [[0, -.1, 0, .4, .4], [.03, .45, 0, .23, .23], [-.05, 1.7, .04, .17, .17], [.05, 3.7, .05, .07, .07]], 0x54463a);
  for (let i = 0; i < 9; i++) { const a = i * 2.4 + R() * .6, r = rr(.6, 1.6), h = 3.7 - r * .5 + rr(-.35, .4); T.push([Math.cos(a) * r, h, Math.sin(a) * r, rr(.5, .85)]); }
  for (const [bx, by, bz, br] of T as [number, number, number, number][]) for (let i = 0; i < 62 * br; i++) { const u = R() * 2 - 1, a = R() * 6.28, q = Math.sqrt(1 - u * u), d = .7 + R() * .45, X = q * Math.cos(a), Z = q * Math.sin(a), n = V3(X, u + .5, Z).normalize(); g.card(V3(bx + X * br * d, by + u * br * .55 * d, bz + Z * br * d), V3(X + rr(-.7, .7), -.2 + rr(-.5, .5), Z + rr(-.7, .7)).normalize(), n, rr(.18, .3), rr(.22, .38), leaf(u * .8 - X * .35 + rr(-.4, .4))); }
  return one(g);
}
function treefern(): Model {
  const g = new Geo(), H = rr(2.3, 3), ln = rr(-.4, .4); bark(g, [[0, -.1, 0, .2, .2], [ln * .2, .7, 0, .14, .14], [ln, H, 0, .13, .13]], 0x46382c);
  for (let f = 0; f < 13; f++) { const a = f / 13 * 6.28 + rr(-.2, .2), L = rr(1.4, 1.95), dr = rr(.7, 1.15); for (let k = 1; k < 15; k++) { const t = k / 15, d = t * L, y = .55 * Math.sin(t * 1.9) - t * t * dr, w = .42 * Math.sin(Math.min(1, t * 1.35 + .12) * 2.6) * (1 - t * .35); for (const e of [-1, 1]) g.card(V3(ln + Math.cos(a) * d, H + y, Math.sin(a) * d), V3(Math.cos(a) * .45 - Math.sin(a) * e, -.12, Math.sin(a) * .45 + Math.cos(a) * e).normalize(), V3(-Math.cos(a) * .2, 1, 0).normalize(), .13, w, leaf(.4 - Math.cos(a) * .4 - t * .35 + rr(-.25, .25))); } }
  return one(g);
}
function berry(): Model { const g = new Geo(); for (let i = 0; i < 170; i++) { const u = R(), a = R() * 6.28, q = Math.sqrt(1 - u * u), n = V3(q * Math.cos(a), u, q * Math.sin(a)); g.card(V3(n.x * .55, .1 + n.y * .65, n.z * .55), n.clone().add(V3(rr(-.6, .6), rr(-.3, .6), rr(-.6, .6))).normalize(), n, .16, .26, leaf(u - .2 + rr(-.3, .3))); if (i % 5 === 0) g.blob(n.x * .72, .16 + n.y * .8, n.z * .72, .075, .075, .075, pick([0xc22e3c, 0xa31f35, 0xd8483f]), 6); } return one(g); }
function rock(s = 1): Model {
  const g = new Geo(); for (const [x, z, q] of [[0, 0, .85], [.75, .35, .5], [-.55, .5, .42]] as const) { const o = R() * 40, ge = new THREE.IcosahedronGeometry(q * s, 3), p = ge.attributes.position!, b = g.p.length / 3, v = V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const u = v.clone().normalize(), k = .66 + noise(u.x * 1.5 + o + 20, u.y * 1.5 + u.z * 1.2 + 20) * .6; v.multiplyScalar(k); v.y *= .85; const m = noise(v.x * 5 + o, v.z * 5 + v.y * 4), c = u.y > .55 && m > .5 ? C(0x5e6a3c) : C(pick([0x77736a, 0x858077, 0x68645c])); g.vert(v.clone().add(V3(x * s, .2 * q, z * s)), u, c.multiplyScalar(.65 + m * .75)); } for (let i = 0; i < p.count; i++) g.i.push(b + i); }
  return one(g);
}
function fern(): Model { const g = new Geo(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + R() * .4, L = rr(.5, .85); for (let k = 0; k < 6; k++) { const t = k / 6; for (const e of [-1, 1]) g.card(V3(Math.cos(a) * t * L, .06 + Math.sin(t * 2.5) * .36, Math.sin(a) * t * L), V3(Math.cos(a) * .6 - Math.sin(a) * e, 0, Math.sin(a) * .6 + Math.cos(a) * e).normalize(), V3(0, 1, 0), .1, .2 * (1 - t * .7), leaf(.35 + rr(-.4, .4))); } } return one(g); }

// ---- camp
const IVORY: ColorFn = (_t, _a, q) => C(0xe6d6b2).lerp(C(0x9c8360), noise(q.x * 7, q.y * 7 + q.z * 5) * .8);
function bone(g: Geo, p: V, q: V, r: number) { const a = V3(...p), b = V3(...q), d = b.clone().sub(a).normalize(), u = V3().crossVectors(d, V3(0, 0, 1)).normalize(); g.loft([0, .12, .5, .88, 1].map((t, i) => { const v = a.clone().lerp(b, t), w = [1.1, .85, .7, .85, 1.1][i]! * r; return [v.x, v.y, v.z, w, w]; }), IVORY, { n: 8, s: 2, up: [0, 0, 1] }); for (const e of [a, b]) for (const k of [-1, 1]) { const v = e.clone().addScaledVector(u, k * r); g.blob(v.x, v.y, v.z, r * 1.3, r * 1.3, r * 1.2, 0xe2d2ae, 7); } }
function campfire(): Model { const g = new Geo(); for (let i = 0; i < 13; i++) { const a = i / 13 * 6.28; g.blob(Math.cos(a) * 1.0, .1, Math.sin(a) * 1.0, .24, .2, .2, pick([0x5a554c, 0x6a655b, 0x4a4640])); } bone(g, [-.72, .16, .2], [.72, .16, .32], .1); bone(g, [-.7, .16, -.3], [.7, .16, -.24], .1); bone(g, [-.62, .38, .5], [.5, .4, -.45], .1); bone(g, [.64, .4, .5], [-.5, .4, -.45], .1); g.blob(0, .01, 0, .75, .05, .75, 0x2a1a12); return one(g, 1.15); }
function hut(cloth: number): Model {
  const g = new Geo(), H = 3.1, Rr = 1.95, dr = Math.PI / 2, cs = [0x8a7052, 0x755c43, 0x9c815e, 0x66503b], pt = Array.from({ length: 22 }, () => [R() * 6.28, R(), pick(cs)] as const), M = 16, N = 48, b = 0; g.born = v => .6 + .33 * Math.max(0, v.y) / H + noise(Math.atan2(v.z, v.x) * 2 + 9, v.y * 1.5) * .05;
  for (let i = 0; i <= M; i++) for (let j = 0; j <= N; j++) { const t = i / M, a = j / N * 6.2832, r = (Rr * (1 - t) * (1 + .12 * Math.sin(t * 3)) + .1) * (1 - .07 * (1 - Math.pow(Math.abs(Math.cos(a * 6)), .7))); let b1 = 9, b2 = 9, cc = 0; for (const [u, v, c] of pt) { let d = Math.abs(a - u); d = Math.min(d, 6.283 - d); const e = Math.hypot(d * (1 - t * .7) * 1.1, (t - v) * 2.1); if (e < b1) { b2 = b1; b1 = e; cc = c; } else if (e < b2) b2 = e; } g.vert(V3(Math.cos(a) * r, t * H, Math.sin(a) * r), V3(Math.cos(a), .6, Math.sin(a)).normalize(), C(t > .56 && t < .66 ? cloth : cc).multiplyScalar((.65 + noise(a * 9, t * 22) * .7) * (b2 - b1 < .06 ? .5 : 1) * (t > .9 ? .5 : 1))); }
  for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { if (Math.abs((j + .5) / N * 6.2832 - dr) < .36 * (1 - i / M * 2.1)) continue; const q = b + i * (N + 1) + j; g.i.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); }
  for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * 6.283; g.born = .17 + i * .045; g.stick([Math.cos(a) * 1.72, 0, Math.sin(a) * 1.72], [Math.cos(a) * -.05, 2.8, Math.sin(a) * -.05], .06, .045, 0x6a5238, 5); g.stick([Math.cos(a) * -.05, 2.8, Math.sin(a) * -.05], [Math.cos(a) * .42, 3.75 + rr(-.2, .2), Math.sin(a) * .42], .045, .03, 0x5a4632, 5); }
  for (const k of [-1, 1]) g.born = .54 + k * .03, g.loft([[k * .85, -.05, 2.0, .11, .11], [k * .95, .65, 2.05, .1, .1], [k * .7, 1.3, 1.85, .08, .08], [k * .05, 1.8, 1.4, .01, .01]], IVORY, { up: [0, 0, 1], n: 7, s: 3 });
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28 + .12; g.born = i % 4 ? .01 + i * .009 : -1; if (Math.abs(a - dr) > .42) g.blob(Math.cos(a) * 2.02, .06, Math.sin(a) * 2.02, .2, .15, .18, pick([0x5e5a52, 0x6a655b]), 6); } return one(g, .95);
}
function pen(cloth: number): Model { const g = new Geo(), n = 14; for (let i = 0; i < n; i++) { const a = i / n * 6.28 + .3, b = (i + 1) / n * 6.28 + .3, r = 2.15, p = (q: number, y: number): V => [Math.cos(q) * r, y, Math.sin(q) * r]; g.born = i % 4 ? i / n * .42 : -1; g.stick(p(a, -.1), [Math.cos(a) * r, rr(1.0, 1.25), Math.sin(a) * r], .075, .05, 0x5a4530); if (i === 3) continue; for (const y of [.4, .8]) g.born = .44 + (y > .5 ? .2 : 0) + i / n * .2, g.stick(p(a, y + rr(-.05, .05)), p(b, y + rr(-.05, .05)), .042, .036, pick([0x6e563c, 0x5e4832]), 5); } g.born = .93; g.stick([Math.cos(1.65) * 2.15, 0, 2.15], [Math.cos(1.65) * 2.15, 2.2, 2.15], .06, .04, 0x5a4530); for (let i = 0; i < 4; i++) g.card(V3(-.17, 2.1 - i * .13, 2.15), V3(1, -.12, 0).normalize(), V3(0, 0, 1), .16, .6 - i * .08, cloth); for (let i = 0; i < 130; i++) g.born = .82 + i / 1300, g.card(V3(rr(-1.5, 1.5), .03, rr(-1.4, 1.4)), V3(rr(-1, 1), .1, rr(-1, 1)).normalize(), V3(0, 1, 0), .07, .35, pick([0x9a8450, 0x7e6a40, 0xb09a60])); return one(g); }
function eggOn(g: Geo, x: number, y: number, z: number, s = 1) { g.loft([[x, y - .15 * s, z, .01, .01], [x, y - .09 * s, z, .085 * s, .085 * s], [x, y, z, .11 * s, .11 * s], [x, y + .1 * s, z, .075 * s, .075 * s], [x, y + .17 * s, z, .01, .01]], (_t, _a, q) => C(0xe2d4b2).lerp(C(0x7a5f45), noise(q.x * 20 + 5, q.y * 20 + q.z * 18) > .56 ? .75 : 0), { up: [1, 0, 0], n: 8, s: 2, bump: 0 }); }
function nest(): Model { const g = new Geo(); for (let i = 0; i < 90; i++) { const a = R() * 6.28, r = rr(.6, 1.0), b = a + rr(.3, .6); g.stick([Math.cos(a) * r, .04 + R() * .22, Math.sin(a) * r], [Math.cos(b) * r, .06 + R() * .22, Math.sin(b) * r], .035, .02, pick([0x6a553c, 0x4c3c2b, 0x86704c]), 4); } return one(g); }
function egg(): Model { const g = new Geo(); eggOn(g, 0, .3, 0, 1.9); return one(g); }

/** Everything the game can draw. The asset viewer lists whatever is in here. */
export function makeModels(): Record<string, Model> {
  const baby = raptor(0xb09c74, 0x5a4a36, 0xd8c8a4, 0x9a6c40);
  return {
    girl: person(0xb08a58, 0x3a2216, 0xb07c56, "bare", 0, true), boy: person(0x6a4a30, 0x1c1512, 0xa47250, "bare"), foeGirl: person(0x54565a, 0x14100e, 0x94664a, "bare", 0, true), foeBoy: person(0x3e4044, 0x0e0b0a, 0x8c6044, "bare"),
    gatherer: person(0xa57c4c, 0x3a2216, 0xb07c56, "none", 0, true), hunter: person(0x5e4028, 0x1c1512, 0x9c6a48, "spear"),
    foeGatherer: person(0x4a4c50, 0x14100e, 0x94664a, "none", 0xb01c1c, true), foeHunter: person(0x34363a, 0x0e0b0a, 0x8c6044, "spear", 0xc41e1e),
    raptor: raptor(0x9a7a54, 0x35291f, 0xccb890, 0xa84428, 0xe8a030), foeRaptor: raptor(0x5a5450, 0x1c1816, 0x8c8478, 0x8c1818, 0xb01c1c), wildRaptor: raptor(0x7c7048, 0x2c2a1c, 0xb0a47c, 0x4c6a70), baby: { ...baby, scale: .48 },
    tree0: tree(), tree1: tree(), tree2: treefern(), tree3: treefern(), berry: berry(), rock0: rock(1.05), rock1: rock(1.15), fern: fern(),
    fire: campfire(), hut: hut(0xc87828), foeHut: hut(0x9c1e1e), pen: pen(0xc87828), nest: nest(), egg: egg(),
  };
}
