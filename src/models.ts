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
/** A material that turns white on top while it snows. All of them share one amount. */
export const chill = { value: 0 };
export const frosty = (m: THREE.MeshLambertMaterial) => { m.onBeforeCompile = s => { s.uniforms.uSnow = chill; s.vertexShader = "varying float vUp;\n" + s.vertexShader.replace("#include <defaultnormal_vertex>", "#include <defaultnormal_vertex>\nvUp = dot(normalize(transformedNormal), normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz));"); s.fragmentShader = "varying float vUp; uniform float uSnow;\n" + s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .86, .95), uSnow * .72 * smoothstep(.5, .95, vUp));").replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;"); }; return m; };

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
    const list = m.bones.map(([name, up, at]) => { const b = new THREE.Bone(), o = up < 0 ? [0, 0, 0] : m.bones![up]![2]; b.position.set(at[0] - o[0]!, at[1] - o[1]!, at[2] - o[2]!); b.userData.y = b.position.y; b.userData.x = b.position.x; parts[name] = b; return b; }); m.bones.forEach(([, up], i) => (up < 0 ? root : list[up]!).add(list[i]!)); root.updateMatrixWorld(true);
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
function person(fur: number, hair: number, skin: number, item: "spear" | "none" | "bare", paint = 0, woman = false, gear = ""): Model {
  const warm = gear.includes("C"), hide = gear.includes("A"), sharp = gear.includes("S");
  const up = { up: [1, 0, 0] as V }, S: ColorFn = (_t, _a, q) => C(skin).multiplyScalar(.8 + noise(q.x * 13 + 2, q.y * 13 + q.z * 9) * .5), F: ColorFn = (_t, _a, q) => C(fur).multiplyScalar(.55 + noise(q.x * 20, q.y * 9 + q.z * 22)), b = new Geo(), spear = item === "spear", elbow = (k: number): V => k > 0 && spear ? [.06, 1.13, .27] : [-.02, 1.12, k * .27];
  const bones: Bone[] = [["hips", -1, [0, .95, 0]], ["body", 0, [0, 1.05, 0]], ["head", 1, [.02, 1.52, 0]], ["legL", 0, [0, .9, -.09]], ["shinL", 3, [.04, .48, -.09]], ["legR", 0, [0, .9, .09]], ["shinR", 5, [.04, .48, .09]], ["armL", 1, [0, 1.4, -.19]], ["foreL", 7, elbow(-1)], ["armR", 1, [0, 1.4, .19]], ["foreR", 9, elbow(1)]]; bones.push(spear ? ["spear", 10, [.3, 1.12, .25]] : ["axe", 10, [.16, .92, .25]]);
  b.skin = v => v.y < .86 ? [0, v.z > 0 ? 5 : 3, .7 * ramp(.86, .62, v.y) * Math.min(1, Math.abs(v.z) / .08)] : chain(v.y, 0, [1.08, .12, 1], [1.52, .04, 2]);
  const sh = woman ? .155 : .2, hip = woman ? .178 : .17; b.loft([[0, .86, 0, .15, .11], [.02, 1.24, 0, sh * .92, .13], [.01, 1.38, 0, sh, .11], [.02, 1.5, 0, .06, .06], [.025, 1.58, 0, .055, .055]], S, { ...up, n: 10 });
  b.loft(woman ? [[0, .5, 0, .215, .19], [0, .9, 0, hip, .14], [.005, 1.1, 0, .135, .115], [.03, 1.27, 0, .165, .15], [.015, 1.38, 0, .15, .12]] : [[0, .6, 0, .2, .18], [0, .95, 0, .17, .135], [.02, 1.3, .015, .2, .145]], F, { ...up, n: 12, bump: .06 });
  for (let i = 0; i < 40; i++) { const a = R() * 6.28; b.card(V3(Math.cos(a) * .17, woman ? .57 : .68, Math.sin(a) * .19), V3(0, -1, 0), V3(Math.cos(a), .2, Math.sin(a)), .06, rr(.08, .16), C(fur).multiplyScalar(rr(.6, 1.2))); }
  for (let i = 0; i < 44; i++) { const a = R() * 6.28; b.card(V3(Math.cos(a) * .12, rr(1.36, 1.46), Math.sin(a) * .18), V3(Math.cos(a) * .5, -1, Math.sin(a) * .6).normalize(), V3(Math.cos(a), .6, Math.sin(a)).normalize(), .07, rr(.08, .15), C(fur).lerp(C(0xb09870), rr(.15, .4))); }
  if (woman) { b.loft([[0, 1.07, 0, .148, .128], [0, 1.12, 0, .146, .126]], 0x4a2c1a, { ...up, n: 10, s: 1, bump: 0 }); for (let i = 0; i < 9; i++) { const a = -1.3 + i / 8 * 2.6; b.blob(.03 + Math.cos(a) * .115, 1.43 - Math.cos(a) * .05, Math.sin(a) * .1, .018, .022, .018, i % 2 ? 0xe8dcc0 : 0xb8502c, 5); } }
  if (warm) for (let i = 0; i < 90; i++) { const a = R() * 6.28, y = rr(1.38, 1.54); b.card(V3(Math.cos(a) * .13, y, Math.sin(a) * .19), V3(Math.cos(a) * .6, -.8, Math.sin(a) * .7).normalize(), V3(Math.cos(a), .7, Math.sin(a)).normalize(), .09, rr(.12, .2), C(pick([0xd8ccb0, 0xc0b090, 0xe8dec8]))); } // a thick pale collar
  if (hide) { b.loft([[0, 1.0, 0, (woman ? .19 : .195), .165], [.015, 1.2, 0, .2, .17], [.02, 1.36, 0, .205, .15]], (_t, _a, q) => C(0x5c4a30).multiplyScalar(.7 + noise(q.x * 16, q.y * 16 + q.z * 13) * .7), { ...up, n: 12, s: 2, bump: .01 }); for (let i = 0; i < 5; i++) b.stick([.19, 1.06 + i * .065, -.075], [.19, 1.06 + i * .065, .075], .016, .016, 0xe0d2b0, 5); for (const k of [-1, 1]) b.blob(0, 1.42, k * .2, .1, .06, .09, 0x4a3a26, 7); } // scaly hide with rib bones across it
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
    if (k > 0 && spear) { b.skin = () => [11, 11, 0]; a.stick([.3, .15, .25], [.3, 2.1, .25], .02, .018, 0x5e452c); a.loft([[.3, 2.06, .25, .016, .03], [.3, 2.16, .25, .014, .05], [.3, sharp ? 2.52 : 2.4, .25, .003, .004]], sharp ? 0xf0e6cc : 0xa8a498, { ...up, n: 5, s: 2, bump: 0 }); if (sharp) for (const y of [1.98, 1.9]) a.stick([.3, y, .25], [.3, y + .04, .25], .034, .034, 0xa32c12, 6); }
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

// ---- walls: sharpened logs that fit together in any direction, and a gate with two doors
function wall(): Model { const g = new Geo(), at = [[-.32, -.3], [.34, -.32], [0, .02], [-.34, .33], [.32, .31]] as const; at.forEach(([x, z], i) => { const h = 1.65 + (i % 3) * .16, c = pick([0x7a5c3e, 0x6a4e34, 0x86684a]); g.born = i * .16; g.stick([x, -.1, z], [x + rr(-.03, .03), h, z], .19, .16, c, 7); g.stick([x, h - .01, z], [x, h + .36, z], .16, .012, 0xc8a878, 7); }); g.born = .85; for (const y of [.55, 1.2]) for (const k of [-1, 1]) { g.stick([-.52, y, k * .46], [.52, y + rr(-.04, .04), k * .46], .045, .045, 0x4a3524, 5); g.stick([k * .46, y, -.52], [k * .46, y, .52], .045, .045, 0x4a3524, 5); } return one(g); }
/** A high seat of poles and hides. Two hunters fit on top. */
function tower(cloth: number): Model {
  const g = new Geo(), F = 2.75; for (const [i, [x, z]] of [[-1, -1], [1, -1], [1, 1], [-1, 1]].entries()) { g.born = .02 + i * .06; g.stick([x! * 1.02, -.1, z! * .9], [x! * .74, F, z! * .62], .13, .1, 0x6a4e34, 7); g.stick([x! * .74, F, z! * .62], [x! * .72, F + (z! < 0 ? 2.35 : .95), z! * .6], .09, .06, 0x6a4e34, 7); g.born = .3; g.blob(x! * 1.04, .08, z! * .92, .26, .16, .24, 0x7a756c, 7); }
  g.born = .36; for (const z of [-1, 1]) { g.stick([-.95, .5, z * .85], [.8, F - .35, z * .66], .055, .05, 0x503c28, 5); g.stick([.95, .5, z * .85], [-.8, F - .35, z * .66], .055, .05, 0x503c28, 5); } for (const x of [-1, 1]) g.stick([x * .98, .5, -.85], [x * .78, F - .35, .66], .055, .05, 0x503c28, 5);
  for (let i = 0; i < 9; i++) { g.born = .5 + i * .012; g.stick([-.98 + i * .245, F, -.86], [-.98 + i * .245, F + .02, .86], .125, .115, pick([0x7a5c3e, 0x6e5238, 0x86684a]), 6); }
  g.born = .64; for (const y of [F + .5, F + .88]) { g.stick([-.84, y, .72], [.84, y, .72], .05, .05, 0x5a4530, 5); for (const x of [-1, 1]) g.stick([x * .84, y, -.7], [x * .84, y, .72], .05, .05, 0x5a4530, 5); }
  g.born = .7; for (let i = 0; i < 6; i++) g.stick([1.32 - i * .02, .32 + i * .42, .12], [1.32 - i * .02, .32 + i * .42, .62], .035, .035, 0x8a6c48, 5); for (const z of [.12, .62]) g.stick([1.36, 0, z], [1.16, F + .3, z], .05, .045, 0x6a4e34, 6); // the ladder
  g.born = v => .78 + .1 * ramp(-1.2, 1.2, v.x); g.loft([[0, F + 2.3, -1.12, 1.06, .02], [0, F + 2.62, -.55, 1.14, .035], [0, F + 2.45, .1, 1.1, .02]], (_t, _a, q) => C(0x8a6a44).multiplyScalar(.6 + noise(q.x * 4, q.z * 5) * .8), { n: 16, s: 4, bump: .02 }); // hide roof
  g.born = .9; g.card(V3(0, F + .86, .78), V3(0, -1, 0), V3(0, .2, 1).normalize(), .7, .85, cloth); g.blob(0, F + .92, .82, .17, .14, .12, 0xd8ccac, 8); for (const k of [-1, 1]) { g.blob(k * .07, F + .94, .92, .035, .04, .03, 0x1a120d, 6); g.loft([[k * .98, F + 2.3, .05, .06, .06], [k * 1.3, F + 2.45, .2, .05, .05], [k * 1.42, F + 2.85, .25, .006, .006]], IVORY, { up: [0, 0, 1], n: 6, s: 3 }); }
  return one(g);
}
/** What is left after a hunt: ribs, a hide and red meat. */
function carcass(): Model {
  const g = new Geo(); g.loft([[-.85, .1, .1, .1, .08], [-.45, .2, 0, .34, .2], [.05, .24, 0, .4, .25], [.5, .17, 0, .28, .16], [.8, .1, -.05, .06, .05]], (t, a, q) => (noise(q.x * 5, q.z * 5) > .47 && a < 1.7 ? C(0x9c3428) : C(0x74603e)).multiplyScalar(.7 + noise(q.x * 12, q.z * 12) * .6 + t * 0), { n: 12, s: 4, bump: .04 });
  for (let i = 0; i < 5; i++) { const x = -.42 + i * .2, h = .52 + Math.sin(i / 4 * 3.14) * .16; for (const k of [-1, 1]) g.loft([[x, .2, k * .3, .03, .035], [x + .02, h * .8, k * .33, .027, .03], [x + .05, h, k * .16, .012, .014]], 0xe8dcc0, { up: [1, 0, 0], n: 5, s: 3, bump: 0 }); } g.stick([-.6, .42, 0], [.62, .4, 0], .05, .04, 0xd8c8a4, 6);
  g.loft([[.82, .1, .1, .06, .07], [1.0, .15, .12, .1, .11], [1.24, .11, .14, .055, .06], [1.38, .08, .15, .015, .02]], 0xe0d2b0, { n: 8, s: 3 }); g.blob(1.06, .19, .2, .03, .035, .025, 0x1a120d, 5); return one(g);
}
/** Saddle, girth strap and stirrup, sized to the animal it lies on. */
function saddle(): Model { const g = new Geo(); g.loft([[-.36, .05, 0, .26, .06], [-.3, .14, 0, .26, .07], [0, .05, 0, .3, .07], [.28, .1, 0, .24, .07], [.36, .22, 0, .1, .06]], 0x6a3c20, { n: 10, s: 3 }); g.loft([[-.48, .0, 0, .3, .03], [0, .01, 0, .32, .035], [.44, .0, 0, .28, .03]], 0xb89a68, { n: 12, s: 3 }); for (const k of [-1, 1]) { g.loft([[-.02, .02, k * .27, .46, .03], [0, -.1, k * .4, .44, .03], [.02, -.34, k * .47, .36, .025]], 0xb89a68, { up: [0, 0, 1], n: 10, s: 3 }); for (let i = 0; i < 9; i++) g.card(V3(-.3 + i * .08, -.32, k * .475), V3(0, -1, k * .1).normalize(), V3(0, .2, k).normalize(), .06, .13, 0xa32c12); } for (const k of [-1, 1]) { g.stick([.05, .02, k * .4], [.08, -.5, k * .5], .035, .035, 0x3a2416, 5); g.stick([-.02, -.52, k * .5], [.18, -.52, k * .5], .035, .035, 0xe0d2b0, 5); } g.blob(.36, .3, 0, .05, .07, .05, 0xe8dcc0, 6); return one(g); }
/** Trophies on poles beside the fire. */
function trophy(boa: boolean): Model {
  const g = new Geo(); if (boa) { for (const x of [-.9, .9]) { g.stick([x, 0, 0], [x * .95, 2.3, 0], .08, .06, 0x5a4530, 6); g.stick([x * .95, 2.3, 0], [x * .95, 2.55, 0], .06, .005, 0xe0d2b0, 6); } g.stick([-1.05, 2.1, 0], [1.05, 2.12, 0], .055, .05, 0x503c28, 6); g.loft([[-1.0, 1.25, .1, .17, .02], [-.62, 2.16, .09, .24, .03], [-.2, 1.15, .11, .27, .02], [.2, 2.16, .09, .25, .03], [.62, 1.2, .11, .2, .02], [.98, 2.1, .09, .08, .02]], (t, _a, q) => (Math.sin(t * 60) > .45 ? C(0x241d10) : C(0x8a7a3c)).multiplyScalar(.7 + noise(q.x * 9, q.y * 9) * .6), { up: [0, 0, 1], n: 10, s: 7, bump: 0 }); return one(g); }
  g.stick([0, 0, 0], [0, 1.5, 0], .12, .09, 0x5a4530, 7); for (const k of [-1, 1]) g.stick([k * .5, 0, .1], [0, .9, 0], .07, .05, 0x503c28, 6); const b = 0xe2d6b8;
  g.loft([[-.55, 1.85, 0, .3, .3], [-.2, 1.95, 0, .36, .34], [.3, 1.86, 0, .24, .27], [.85, 1.75, 0, .17, .2], [1.12, 1.68, 0, .08, .11]], b, { n: 12, s: 4, bump: .02 }); g.loft([[-.45, 1.5, 0, .27, .08], [.2, 1.36, 0, .2, .09], [.95, 1.34, 0, .1, .07]], 0xcabd9c, { n: 9, s: 3 }); for (const k of [-1, 1]) { g.blob(-.08, 2.02, k * .31, .13, .12, .08, 0x140c0a, 7); g.blob(.42, 1.86, k * .22, .15, .1, .07, 0x140c0a, 7); g.blob(1.0, 1.76, k * .08, .05, .04, .05, 0x140c0a, 5); for (let i = 0; i < 8; i++) { const x = .2 + i * .11, z = k * (.2 - i * .014); g.stick([x, 1.62, z], [x - .02, 1.62 - .19 + (i % 3) * .03, z], .032, .004, 0xf4ecd4, 5); if (i % 2) g.stick([x, 1.42, z * .8], [x, 1.55, z * .8], .026, .004, 0xf4ecd4, 5); } }
  return one(g);
}
function gate(cloth: number): Model {
  const g = new Geo(); for (const k of [-1, 1]) { g.born = k < 0 ? .02 : .12; g.stick([k * 1.42, -.1, 0], [k * 1.4, 2.7, 0], .19, .15, 0x6a4e34, 8); g.stick([k * 1.4, 2.7, 0], [k * 1.4, 3.05, 0], .15, .01, 0xc8a878, 7); g.born = .3; for (const y of [.5, 1.6]) g.stick([k * 1.2, y, 0], [k * 1.2, y + .14, 0], .2, .2, 0x3e2c1c, 7); g.born = .75; g.loft([[k * 1.38, 2.2, .1, .1, .1], [k * 1.75, 2.35, .3, .08, .08], [k * 1.9, 2.8, .4, .05, .05], [k * 1.75, 3.2, .4, .008, .008]], IVORY, { up: [0, 0, 1], n: 7, s: 3 }); }
  g.born = .5; g.stick([-1.7, 2.45, 0], [1.7, 2.52, 0], .12, .12, 0x5a4530, 7); g.born = .65; g.blob(0, 2.5, .2, .24, .2, .16, 0xd8ccac, 8); g.blob(.02, 2.34, .3, .13, .12, .11, 0xcabd9c, 7); for (const k of [-1, 1]) { g.blob(k * .1, 2.52, .34, .05, .055, .03, 0x1a120d, 6); g.born = .85; g.card(V3(k * .85, 2.45, .14), V3(0, -1, 0), V3(0, .2, 1).normalize(), .34, .75, cloth); }
  const door = (k: number) => { const d = new Geo(); for (let i = 0; i < 5; i++) { const x = k * (.13 + i * .245), h = 1.75 + (i % 2) * .12; d.stick([x, .06, 0], [x, h, 0], .125, .115, pick([0x7a5c3e, 0x6e5238, 0x86684a]), 6); d.stick([x, h, 0], [x, h + .24, 0], .115, .01, 0xc8a878, 6); } for (const y of [.5, 1.35]) d.stick([k * .02, y, .13], [k * 1.24, y, .13], .06, .06, 0x4a3524, 5); return d.build(); };
  return { parts: [{ name: "body", geo: g.build(), at: [0, 0, 0] }, { name: "doorL", geo: door(1), at: [-1.27, 0, 0] }, { name: "doorR", geo: door(-1), at: [1.27, 0, 0] }], scale: 1 };
}

// ---- the other dinosaurs. One builder: a spine to follow, joints along it, and legs. Each animal adds its own head and armor.
type Dino = {
  spine: number[][]; cut: [number, number, number, number, number]; // where tail tip, tail, chest, neck and head begin
  hide: [number, number, number]; mark?: (q: THREE.Vector3, a: number) => number; hind: [number, number, number, number]; front?: [number, number, number, number]; feather?: number; strap?: number; n?: number; scale: number;
  more: (g: Geo, skin: ColorFn, on: (bone: number) => void) => void;
};
// Joints, in order: 0 hips, 1 body, 2 neck, 3 head, 4 and 5 tail, 6 to 8 left leg, 9 to 11 right leg, then arms
function dino(o: Dino, band = 0): Model {
  const g = new Geo(), [B, D, Y] = o.hide.map(C) as [THREE.Color, THREE.Color, THREE.Color], [t2, t1, bd, nk, hd] = o.cut, [hx, hy, hz, hw] = o.hind;
  const mid = (x: number): V => { let i = 0; while (i < o.spine.length - 2 && x > o.spine[i + 1]![0]!) i++; const a = o.spine[i]!, b = o.spine[i + 1]!, f = Math.max(0, Math.min(1, (x - a[0]!) / (b[0]! - a[0]!))); return [x, a[1]! + (b[1]! - a[1]!) * f, 0]; };
  const bones: Bone[] = [["hips", -1, [hx, hy, 0]], ["body", 0, mid(bd)], ["neck", 1, mid(nk)], ["head", 2, mid(hd)], ["tail1", 0, mid(t1)], ["tail2", 4, mid(t2)]];
  for (const [n, k, up] of [["L", -1, 6], ["R", 1, 9]] as const) bones.push(["leg" + n, 0, [hx, hy * .93, k * hz * .9]], ["shin" + n, up, [hx + hy * .15, hy * .6, k * hz]], ["foot" + n, up + 1, [hx - hy * (o.front ? .06 : .13), hy * .3, k * hz]]);
  if (o.front) for (const [n, k, up] of [["L", -1, 12], ["R", 1, 14]] as const) bones.push(["arm" + n, 1, [o.front[0], o.front[1], k * o.front[2] * .9]], ["fore" + n, up, [o.front[0] - .08, o.front[1] * .57, k * o.front[2] * 1.05]]);
  else bones.push(["wingL", 1, [bd + (nk - bd) * .75, mid(bd + (nk - bd) * .75)[1] - .12, -.24]], ["wingR", 1, [bd + (nk - bd) * .75, mid(bd + (nk - bd) * .75)[1] - .12, .24]]);
  const skin: ColorFn = (_t, a, q) => { const c = B.clone(), pebble = .72 + noise(q.x * 15, q.y * 15 + q.z * 13) * .55; c.lerp(Y, ramp(1.55, 2.5, a) * .85).lerp(D, Math.max(0, .5 - a * .4)); const m = o.mark?.(q, a) ?? 0; if (m > 0 && a < 2.1) c.lerp(D, m); return c.multiplyScalar(pebble); };
  const follow: Geo["skin"] = v => chain(v.x, 5, [t2, .35, 4], [t1, .3, 0], [bd, .28, 1], [nk, .18, 2], [hd, .1, 3]); g.skin = follow;
  const at = g.loft(o.spine, skin, { n: o.n ?? 14, s: 5, bump: .035 });
  if (o.feather) for (let i = 0; i < o.feather; i++) { const t = .12 + R() * .83, a = R() * 6.283, q = at(t, a), aa = a > Math.PI ? 6.283 - a : a; g.card(q.p, q.t.multiplyScalar(-1).addScaledVector(q.n, .25).normalize(), q.n, .13, rr(.16, .32), skin(t, aa, q.p).multiplyScalar(rr(.8, 1.3))); }
  for (const [k, T] of [[-1, 6], [1, 9]] as const) {
    const h = hy, z = k * hz; g.skin = v => v.y > h * .8 ? [T, 0, .8 * ramp(h * .8, h * 1.1, v.y)] : chain(-v.y, T, [-h * .6, h * .07, T + 1], [-h * .3, h * .05, T + 2]);
    g.loft([[hx - h * .07, h * 1.02, z * .72, hw * .85, hw * 1.45], [hx + h * .04, h * .8, z, hw, hw * 1.4], [hx + h * .14, h * .58, z * 1.02, hw * .68, hw * .9], [hx + h * .01, h * .42, z * 1.02, hw * .46, hw * .54]], skin, { up: [1, 0, 0], n: 10, s: 3 });
    if (o.front) { g.loft([[hx + h * .02, h * .45, z * 1.02, hw * .48, hw * .56], [hx - h * .06, h * .25, z, hw * .42, hw * .46], [hx, h * .09, z, hw * .5, hw * .54], [hx + .02, .0, z, hw * .56, hw * .6]], skin, { up: [1, 0, 0], n: 9, s: 3 }); for (const a of [-.55, 0, .55]) g.blob(hx + hw * .5 * Math.cos(a), .06, z + Math.sin(a) * hw * .5, .07, .06, .06, 0x2c2620, 5); }
    else { g.loft([[hx + h * .01, h * .45, z * 1.02, hw * .46, hw * .52], [hx - h * .13, h * .3, z, hw * .32, hw * .36], [hx - h * .06, h * .12, z, hw * .27, hw * .3], [hx + h * .02, h * .04, z, hw * .33, hw * .26]], skin, { up: [1, 0, 0], n: 8, s: 3 }); for (const a of [-.45, 0, .45]) { const L = h * .27; g.stick([hx + h * .02, h * .045, z], [hx + Math.cos(a) * L, .03, z + Math.sin(a) * L], hw * .2, hw * .1, 0x4a4036, 5); g.stick([hx + Math.cos(a) * L, .035, z + Math.sin(a) * L], [hx + Math.cos(a) * L * 1.28, .01, z + Math.sin(a) * L * 1.28], hw * .1, .006, 0x120e0b, 4); } }
    if (o.front) { const [x, y, fz, w] = o.front, q = k * fz, A = k < 0 ? 12 : 14; g.skin = v => v.y > y * .82 ? [A, 1, .8 * ramp(y * .82, y * 1.12, v.y)] : chain(-v.y, A, [-y * .57, y * .08, A + 1]); g.loft([[x + .04, y * 1.08, q * .72, w * .9, w * 1.25], [x - .06, y * .82, q, w, w * 1.1], [x - .1, y * .57, q * 1.06, w * .72, w * .78], [x + .02, y * .28, q, w * .52, w * .55], [x + .04, 0, q, w * .66, w * .66]], skin, { up: [1, 0, 0], n: 9, s: 3 }); for (const a of [-.55, 0, .55]) g.blob(x + .04 + w * .55 * Math.cos(a), .05, q + Math.sin(a) * w * .55, .06, .05, .05, 0x2c2620, 5); }
  }
  if (band) { const girth = (x: number) => { let i = 0; while (i < o.spine.length - 2 && x > o.spine[i + 1]![0]!) i++; const a = o.spine[i]!, b = o.spine[i + 1]!, f = (x - a[0]!) / (b[0]! - a[0]!), m = (k: number) => a[k]! + (b[k]! - a[k]!) * f; return [x, m(1), 0, m(3) * 1.1 + .015, m(4) * 1.1 + .015]; }, x = o.strap ?? nk + .12; g.skin = follow; g.loft([girth(x), girth(x + .16)], band, { n: 12, s: 1, bump: 0 }); g.loft([girth(x + .2), girth(x + .25)], 0xe8d8b0, { n: 12, s: 1, bump: 0 }); } // tame ones wear their tribe's color
  o.more(g, skin, b => { g.skin = b < 0 ? follow : () => [b, b, 0]; });
  return { parts: [{ name: "mesh", geo: g.build(), at: [0, 0, 0] }], bones, scale: o.scale };
}
/** Small, deep-set eyes under a brow: the difference between an animal and a toy. */
const eyes = (g: Geo, x: number, y: number, z: number, r: number, iris: number, brow: number) => { for (const k of [-1, 1]) { g.blob(x, y, k * z, r, r, r * .7, iris, 6); g.blob(x + r * .15, y, k * (z + r * .45), r * .5, r * .75, r * .45, 0x050303, 5); g.stick([x - r * 2.2, y + r * 1.25, k * (z - r * .2)], [x + r * 2, y + r * .85, k * (z - r * .1)], r * .75, r * .4, brow, 5); } };
const lips = (g: Geo, a: V, b: V, w = .012) => { for (const k of [1, -1]) g.stick([a[0], a[1], k * a[2]], [b[0], b[1], k * b[2]], w, w * .7, 0x140e0a, 4); };

const triceratops = (band = 0) => dino({
  spine: [[-2.75, .7, 0, .02, .02], [-2.1, .92, 0, .12, .13], [-1.4, 1.25, 0, .32, .36], [-.6, 1.5, 0, .6, .64], [.2, 1.48, 0, .68, .66], [.85, 1.32, 0, .5, .52], [1.25, 1.34, 0, .34, .38], [1.55, 1.36, 0, .33, .36], [1.95, 1.22, 0, .23, .29], [2.3, 1.06, 0, .12, .2], [2.52, .92, 0, .035, .08]], cut: [-2, -1.15, .1, 1.05, 1.4],
  hide: [0x76684e, 0x3a3226, 0xa8987a], mark: (q, a) => noise(q.x * 2.2 + 4, q.y * 2 + q.z * 2) > .56 && a < 1.7 ? .55 : 0, hind: [-.7, 1.4, .42, .25], front: [.75, 1.15, .44, .2], scale: 1.16, strap: .3,
  more: (g, skin, on) => { on(3);
    g.loft([[1.55, 1.42, 0, .3, .1], [1.36, 1.8, 0, .62, .075], [1.12, 2.15, 0, .74, .055], [.94, 2.4, 0, .56, .04], [.88, 2.5, 0, .2, .02]], (_t, a, q) => { const r = Math.hypot(q.z, (q.y - 1.6) * .9), c = C(0x7e6a4a).lerp(C(0x8a3a1c), ramp(.28, .5, r) * (1 - ramp(.62, .78, r)) * .75); return c.multiplyScalar(.7 + noise(q.z * 9, q.y * 9) * .55); }, { up: [1, 0, 0], n: 20, s: 5, bump: .02 });
    for (let i = 0; i < 17; i++) { const a = -2.0 + i / 16 * 4, y = 1.93 + Math.cos(a) * .56, z = Math.sin(a) * .74; g.blob(1.24 - (y - 1.8) * .55, y, z, .05, .08, .075, 0xb8a47c, 5); }
    for (const k of [-1, 1]) { g.loft([[1.62, 1.5, k * .2, .09, .09], [1.8, 1.8, k * .27, .075, .075], [2.08, 2.0, k * .3, .05, .05], [2.45, 2.08, k * .27, .008, .008]], (t) => C(0xc8b48c).lerp(C(0x4a3c2c), t * .8), { n: 8, s: 3, bump: 0 }); g.blob(1.5, 1.12, k * .34, .1, .08, .07, 0x9a8664, 6); g.stick([2.24, 1.13, k * .13], [2.32, 1.1, k * .11], .03, .02, 0x1c1510, 5); }
    g.loft([[2.12, 1.24, 0, .08, .09], [2.2, 1.42, 0, .055, .06], [2.27, 1.56, 0, .008, .008]], 0xb8a47c, { up: [1, 0, 0], n: 7, s: 2, bump: 0 }); g.loft([[2.22, 1.02, 0, .12, .19], [2.42, .95, 0, .08, .15], [2.56, .82, 0, .02, .04]], 0x4a4034, { n: 8, s: 2, bump: 0 }); lips(g, [1.72, 1.02, .27], [2.42, .88, .06]); eyes(g, 1.78, 1.38, .27, .035, 0xa8742c, 0x4e422f); void skin; },
}, band);
const parasaurolophus = (band = 0) => dino({
  spine: [[-3.1, 1.35, 0, .02, .03], [-2.3, 1.42, 0, .08, .2], [-1.4, 1.5, 0, .17, .34], [-.6, 1.6, 0, .36, .52], [.1, 1.55, 0, .42, .54], [.75, 1.5, 0, .3, .38], [1.15, 1.75, 0, .17, .23], [1.45, 2.05, 0, .14, .18], [1.66, 2.14, 0, .14, .17], [1.95, 2.02, 0, .1, .13], [2.25, 1.88, 0, .09, .08], [2.38, 1.84, 0, .08, .035]], cut: [-2.1, -1.1, .1, .85, 1.55],
  hide: [0x6e7a4e, 0x34402c, 0xb8b084], mark: (q, a) => Math.sin(q.x * 6 + noise(q.x * 2, q.z * 3) * 4) > .35 && a < 1.5 ? .6 : 0, hind: [-.5, 1.55, .27, .19], front: [.6, 1.2, .26, .1], scale: 1.12, strap: .9,
  more: (g, _s, on) => { on(3); g.loft([[1.86, 2.16, 0, .05, .06], [1.55, 2.36, 0, .06, .085], [1.15, 2.6, 0, .055, .08], [.78, 2.68, 0, .035, .05], [.7, 2.67, 0, .01, .01]], t => C(0x9a4a24).lerp(C(0xd8a040), Math.sin(t * 9) > .2 ? .55 : 0), { n: 9, s: 4, bump: 0 }); lips(g, [1.72, 1.98, .125], [2.34, 1.82, .075]); eyes(g, 1.72, 2.14, .125, .03, 0xc88a30, 0x46502f); for (const k of [-1, 1]) g.stick([2.14, 1.94, k * .07], [2.24, 1.92, k * .065], .022, .014, 0x1c1510, 5); },
}, band);
const ankylosaurus = (band = 0) => dino({
  spine: [[-2.95, .8, 0, .06, .06], [-2.2, .82, 0, .09, .08], [-1.4, .92, 0, .24, .2], [-.6, 1.08, 0, .72, .44], [.2, 1.05, 0, .82, .46], [.85, .95, 0, .56, .38], [1.15, .92, 0, .28, .26], [1.4, .9, 0, .29, .25], [1.72, .82, 0, .22, .19], [1.95, .74, 0, .12, .1]], cut: [-2, -1.15, .1, .95, 1.25],
  hide: [0x7a6442, 0x40321f, 0xa89468], mark: (q, a) => a < 1.2 && noise(q.x * 5, q.z * 5) > .5 ? .5 : 0, hind: [-.6, .95, .5, .2], front: [.65, .85, .5, .17], n: 16, scale: 1.24, strap: -1.6,
  more: (g, _s, on) => { on(-1);
    for (let i = 0; i < 11; i++) { const x = -1.65 + i * .25, w = Math.sqrt(Math.max(.05, 1 - ((x + .1) / 1.6) ** 2)); for (const a of [-1.2, -.72, -.25, .25, .72, 1.2]) { const z = Math.sin(a) * .8 * w, y = 1.04 + Math.cos(a) * .46 * w + (x < -1 ? -.12 : 0), r = .075 + .035 * w; g.loft([[x, y - .03, z, r * 1.25, r * 1.5], [x - .03, y + .06, z * 1.05, r * .7, r * .8], [x - .07, y + .13, z * 1.08, .01, .01]], 0xb09a70, { up: [1, 0, 0], n: 6, s: 1, bump: 0 }); } }
    for (const k of [-1, 1]) for (let i = 0; i < 7; i++) { const x = -1.05 + i * .32, w = Math.sqrt(Math.max(.05, 1 - ((x + .1) / 1.5) ** 2)); g.loft([[x, 1.0, k * .72 * w, .06, .11], [x - .06, 1.0, k * (.86 * w + .1), .03, .06], [x - .12, 1.02, k * (.94 * w + .18), .005, .005]], 0xc4ae82, { up: [0, 1, 0], n: 6, s: 1, bump: 0 }); }
    on(5); g.blob(-3.05, .82, 0, .27, .17, .3, 0x8a7450, 10); g.blob(-3.1, .84, .2, .17, .13, .16, 0x9a845c, 8); g.blob(-3.1, .84, -.2, .17, .13, .16, 0x9a845c, 8);
    on(3); for (const k of [-1, 1]) { g.loft([[1.28, 1.05, k * .2, .07, .08], [1.12, 1.12, k * .36, .008, .008]], 0xc4ae82, { n: 6, s: 1, bump: 0 }); g.loft([[1.32, .82, k * .24, .06, .07], [1.18, .78, k * .4, .008, .008]], 0xc4ae82, { n: 6, s: 1, bump: 0 }); g.stick([1.86, .82, k * .08], [1.92, .8, k * .07], .022, .016, 0x1c1510, 5); } for (let i = 0; i < 9; i++) g.blob(1.3 + (i % 3) * .14, 1.1 - (i % 3) * .035, (Math.floor(i / 3) - 1) * .13, .07, .035, .06, 0x94805a, 5); lips(g, [1.42, .76, .26], [1.93, .69, .08]); eyes(g, 1.56, .95, .235, .03, 0xa8742c, 0x5c4a30); },
}, band);
const gallimimus = (band = 0) => dino({
  spine: [[-2.6, 1.5, 0, .02, .02], [-1.8, 1.45, 0, .06, .07], [-1.0, 1.42, 0, .13, .17], [-.3, 1.42, 0, .23, .31], [.3, 1.42, 0, .22, .3], [.6, 1.6, 0, .13, .18], [.76, 1.98, 0, .075, .09], [.92, 2.4, 0, .062, .07], [1.06, 2.58, 0, .08, .085], [1.24, 2.56, 0, .06, .062], [1.46, 2.5, 0, .025, .03]], cut: [-1.7, -.8, .05, .62, .98],
  hide: [0xa88a5c, 0x5a4228, 0xe0d0a8], mark: (q, a) => a < 1.3 && Math.sin(q.x * 13) > .5 ? .5 : 0, hind: [-.15, 1.45, .17, .115], feather: 330, scale: 1.02,
  more: (g, skin, on) => { on(3); lips(g, [1.1, 2.52, .065], [1.44, 2.485, .02], .008); g.loft([[1.26, 2.565, 0, .052, .05], [1.4, 2.53, 0, .034, .036], [1.5, 2.49, 0, .008, .01]], 0x4a3e30, { n: 7, s: 2, bump: 0 }); eyes(g, 1.12, 2.61, .07, .034, 0x8a4a1c, 0x6a5030); for (const k of [-1, 1]) { on(k < 0 ? 12 : 13); g.loft([[.42, 1.32, k * .2, .055, .06], [.2, 1.08, k * .27, .038, .04], [.52, .95, k * .24, .022, .022]], skin, { n: 6, s: 3 }); for (let i = 0; i < 14; i++) g.card(V3(.4 - i * .015, 1.3 - i * .022, k * .27), V3(-.75, -.6, k * .1).normalize(), V3(0, .3, k).normalize(), .13, rr(.3, .48), C(i % 3 ? 0x7a5c38 : 0x4a3420)); } on(-1); for (let i = 0; i < 12; i++) for (const k of [-1, 1]) g.card(V3(-1.7 - i * .075, 1.46, k * .04), V3(-1, 0, k * .5).normalize(), V3(0, 1, 0), .12, .34, C(i % 3 ? 0x8a6c44 : 0x3e2c1a)); },
}, band);
/** A small plant eater on two legs. It has no weapons, so it runs. */
const dryosaurus = (band = 0) => dino({
  spine: [[-2.5, .98, 0, .015, .02], [-1.75, 1.04, 0, .05, .07], [-1.0, 1.1, 0, .11, .16], [-.35, 1.14, 0, .2, .28], [.2, 1.1, 0, .2, .27], [.52, 1.2, 0, .13, .17], [.74, 1.42, 0, .08, .1], [.92, 1.64, 0, .072, .085], [1.08, 1.72, 0, .085, .1], [1.26, 1.68, 0, .066, .078], [1.42, 1.61, 0, .04, .045], [1.47, 1.59, 0, .015, .02]], cut: [-1.7, -.8, .05, .56, .98],
  hide: [0x8a7a48, 0x3c4028, 0xe0d4a8], mark: (q, a) => a < .5 ? .75 : a < 1.4 && noise(q.x * 5 + 2, q.y * 5 + q.z * 4) > .56 ? .6 : 0, hind: [-.15, 1.1, .15, .105], scale: 1.02,
  more: (g, skin, on) => { on(3); lips(g, [1.12, 1.65, .068], [1.44, 1.585, .02], .008); g.loft([[1.32, 1.655, 0, .052, .05], [1.44, 1.605, 0, .034, .036], [1.5, 1.57, 0, .01, .012]], 0x4e4434, { n: 7, s: 2, bump: 0 }); eyes(g, 1.13, 1.755, .072, .032, 0x7a4a1c, 0x4a4a2c); for (const k of [-1, 1]) { on(k < 0 ? 12 : 13); g.loft([[.38, 1.04, k * .17, .042, .05], [.34, .84, k * .2, .03, .034], [.5, .72, k * .18, .018, .018]], skin, { n: 6, s: 3 }); } },
}, band);
const tyrannosaurus = (band = 0) => dino({
  spine: [[-4.3, 2.05, 0, .03, .03], [-3.2, 1.98, 0, .14, .17], [-2.1, 2.0, 0, .29, .38], [-1.0, 2.1, 0, .48, .66], [-.1, 2.08, 0, .56, .74], [.75, 2.1, 0, .47, .62], [1.2, 2.42, 0, .34, .47], [1.52, 2.75, 0, .3, .4], [1.82, 2.84, 0, .35, .42], [2.2, 2.8, 0, .27, .36], [2.7, 2.7, 0, .18, .28], [3.05, 2.64, 0, .12, .2], [3.16, 2.62, 0, .04, .08]], cut: [-3, -1.5, .1, .95, 1.62],
  hide: [0x5e5038, 0x2a2218, 0x9c8a68], mark: (q, a) => a < 1.5 && Math.sin(q.x * 4.2 + noise(q.x, q.z * 2) * 5) > .3 ? .65 : 0, hind: [-.35, 2.15, .42, .3], n: 16, scale: 1.14,
  more: (g, skin, on) => { on(3); lips(g, [1.86, 2.52, .3], [3.1, 2.5, .07], .02); for (const k of [-1, 1]) { g.loft([[1.95, 3.08, k * .24, .05, .06], [2.12, 3.13, k * .22, .055, .07], [2.32, 3.04, k * .17, .03, .04]], 0x6a3420, { n: 7, s: 2, bump: .01 }); g.stick([2.92, 2.78, k * .1], [3.0, 2.76, k * .08], .032, .02, 0x120d0a, 5); g.blob(1.85, 2.66, k * .3, .2, .2, .07, 0x54472f, 8); } for (let i = 0; i < 8; i++) g.blob(2.4 + i * .07, 3.0 - i * .032, 0, .05, .035, .05, 0x443826, 5); eyes(g, 2.12, 2.95, .25, .045, 0xd89a28, 0x33281a);
    for (const k of [-1, 1]) { on(k < 0 ? 12 : 13); g.loft([[.85, 1.75, k * .34, .1, .11], [.78, 1.5, k * .4, .06, .065], [.98, 1.4, k * .37, .035, .035]], skin, { n: 7, s: 3 }); for (const d of [-.03, .03]) g.stick([.98, 1.4, k * .37 + d], [1.1, 1.33, k * .36 + d], .018, .005, 0x120e0b, 4); } on(-1); for (let i = 0; i < 90; i++) { const x = -1.4 + R() * 2.5; g.card(V3(x, 2.68 + rr(-.05, .05) + Math.max(0, x - .6) * .45, rr(-.12, .12)), V3(-1, .25, 0).normalize(), V3(0, .5, pick([-1, 1])).normalize(), .08, rr(.12, .24), 0x2e251a); } },
}, band);
const therizinosaurus = (band = 0) => dino({
  spine: [[-2.0, 1.75, 0, .03, .03], [-1.4, 1.8, 0, .14, .17], [-.8, 1.88, 0, .34, .42], [-.15, 2.0, 0, .52, .66], [.4, 2.3, 0, .42, .54], [.75, 2.75, 0, .22, .28], [.95, 3.2, 0, .13, .15], [1.12, 3.55, 0, .11, .12], [1.3, 3.66, 0, .115, .12], [1.5, 3.6, 0, .08, .085], [1.72, 3.52, 0, .03, .04]], cut: [-1.4, -.7, .0, .65, 1.2],
  hide: [0x8a7a5a, 0x3c3426, 0xc4b48c], mark: (q, a) => a < 1.6 && noise(q.x * 4, q.y * 3) > .55 ? .5 : 0, hind: [-.2, 1.8, .33, .23], feather: 560, scale: 1.0,
  more: (g, skin, on) => { on(3); lips(g, [1.3, 3.57, .1], [1.7, 3.5, .03], .009); g.loft([[1.52, 3.6, 0, .065, .07], [1.74, 3.5, 0, .015, .02]], 0x4a4034, { n: 7, s: 2, bump: 0 }); eyes(g, 1.36, 3.7, .1, .03, 0xa8642c, 0x4a3e2a); for (const k of [-1, 1]) { on(k < 0 ? 12 : 13); g.loft([[.5, 2.25, k * .36, .12, .13], [.5, 1.75, k * .5, .08, .09], [.95, 1.6, k * .46, .06, .06]], skin, { n: 8, s: 3 }); for (let i = 0; i < 22; i++) g.card(V3(.52 + rr(-.1, .1), 2.2 - i * .028, k * .52), V3(-.55, -.8, k * .15).normalize(), V3(0, .2, k).normalize(), .15, rr(.32, .5), C(i % 3 ? 0x7a6a4a : 0x3c3426)); for (const d of [-.07, 0, .07]) g.loft([[.95, 1.6, k * .46 + d, .035, .035], [1.3, 1.45, k * .46 + d * 1.5, .028, .03], [1.6, 1.12, k * .46 + d * 1.8, .005, .006]], 0x2a231b, { n: 5, s: 3, bump: 0 }); } },
}, band);
/** Titanoboa: 13 meters of snake, thick in the middle, with the dark round blotches of an anaconda. */
const SNAKE = { back: .56, front: .6, tail: 15 };
const scales = (x: number, a: number, side: number) => { // two rows of blotches along the back that take turns, and ringed spots on the sides
  const spot = (o: number, at: number, w: number, h: number) => Math.hypot((((x / .66 + o) % 1 + 1) % 1 - .5) * .66 / w, (a - at) / h) + (noise(x * 5 + side * 3, a * 4) - .5) * .5, c = C(0x71633a).lerp(C(0x4c4426), noise(x * 2.4, a * 2 + side) * .7).lerp(C(0xc0aa68), ramp(1.85, 2.5, a) * .9), top = spot(side > 0 ? 0 : .5, .52, .235, .44), low = spot(side > 0 ? .5 : 0, 1.62, .15, .3);
  if (top < 1.1) c.lerp(C(0x18140c), top < .92 ? .92 : .5); if (low < 1.25) c.lerp(low < .6 ? C(0xc89a44) : C(0x1c170d), .85); return c.multiplyScalar(.76 + noise(x * 19, a * 11) * .46);
};
function titanoboa(band = 0): Model {
  const g = new Geo(), H = (x: number) => { const k = [[-9.3, .02], [-8.2, .11], [-6.6, .22], [-4.6, .33], [-2.4, .39], [-.4, .38], [.8, .31], [1.6, .23], [2.4, .18]] as const; let i = 0; while (i < k.length - 2 && x > k[i + 1]![0]) i++; const [a, u] = k[i]!, [b, v] = k[i + 1]!; return u + (v - u) * Math.max(0, Math.min(1, (x - a) / (b - a))); };
  const bones: Bone[] = [["hips", -1, [0, H(0), 0]]], J: [number, number, number][] = [], at = (x: number): V => [x, H(x), 0]; for (let i = 1; i <= 3; i++) bones.push(["f" + i, i - 1, at(i * SNAKE.front)]); bones.push(["head", 3, at(2.4)]); for (let i = 1; i <= SNAKE.tail; i++) bones.push(["t" + i, i === 1 ? 0 : i + 3, at(-i * SNAKE.back)]);
  for (let i = SNAKE.tail; i >= 1; i--) J.push([-i * SNAKE.back, .27, i === 1 ? 0 : i + 3]); for (let i = 1; i <= 3; i++) J.push([i * SNAKE.front, .28, i]); J.push([2.4, .1, 4]); g.skin = v => chain(v.x, SNAKE.tail + 4, ...J);
  const k: number[][] = []; for (let x = -9.3; x < 2.5; x += .29) k.push([x, H(x) * .97, 0, H(x) * 1.06, H(x)]); g.loft(k, (_t, a, q) => scales(q.x, a, q.z), { n: 24, s: 3, bump: .008 });
  if (band) { g.loft([1.2, 1.45].map(x => [x, H(x), 0, H(x) * 1.2, H(x) * 1.14]), band, { n: 14, s: 2, bump: 0 }); g.loft([1.5, 1.58].map(x => [x, H(x), 0, H(x) * 1.2, H(x) * 1.14]), 0xe8d8b0, { n: 14, s: 1, bump: 0 }); }
  g.skin = () => [4, 4, 0]; const face: ColorFn = (_t, a, q) => { const y = 2.95 - q.x, c = C(0x6a5c36).lerp(C(0x3c341e), a < .28 ? .85 : noise(q.x * 6, a * 5) * .4).lerp(C(0xc8b478), ramp(1.75, 2.05, a) * .95); if (Math.abs(a - 1.42 - y * .32) < .17 && q.x < 2.98) c.lerp(C(0x120e08), .92); return c.multiplyScalar(.8 + noise(q.x * 17, a * 9) * .36); };
  g.loft([[2.2, .19, 0, .19, .17], [2.42, .2, 0, .25, .175], [2.66, .21, 0, .315, .185], [2.86, .205, 0, .27, .165], [3.06, .195, 0, .19, .135], [3.22, .185, 0, .13, .1], [3.29, .18, 0, .05, .05]], face, { n: 20, s: 6, bump: .006 }); lips(g, [2.7, .15, .29], [3.25, .15, .09], .012);
  for (const e of [1, -1]) { g.blob(2.95, .3, e * .165, .045, .042, .035, 0xd8a030, 7); g.blob(2.96, .302, e * .192, .014, .034, .014, 0x050303, 5); g.stick([2.82, .335, e * .17], [3.05, .315, e * .14], .03, .016, 0x3a321c, 5); g.stick([3.2, .24, e * .055], [3.23, .235, e * .05], .012, .01, 0x0c0906, 4); }
  g.stick([3.26, .15, 0], [3.5, .13, 0], .012, .01, 0x3a0e14, 4); for (const e of [1, -1]) g.stick([3.5, .13, 0], [3.64, .15, e * .06], .009, .003, 0x3a0e14, 4); return { parts: [{ name: "mesh", geo: g.build(), at: [0, 0, 0] }], bones, scale: 1.05 };
}
/** What someone looks like in the grip of the snake: two loops of it around them. */
function coil(): Model { const g = new Geo(), k: number[][] = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * 13.2, r = i === 0 || i === 16 ? .1 : .2; k.push([Math.cos(a) * .52, .2 + i / 16 * .85, Math.sin(a) * .52, r, r]); } g.loft(k, (t, a) => scales(t * 6.4, a, 1), { n: 12, s: 5, bump: .008 }); return one(g); }
/** Dire wolf: a deep chest, long legs, a big square muzzle and a thick winter collar of fur. */
function direwolf(band = 0): Model {
  const g = new Geo(), bones: Bone[] = [["hips", -1, [-.45, 1.0, 0]], ["body", 0, [0, 1.0, 0]], ["neck", 1, [.56, 1.1, 0]], ["head", 2, [.92, 1.37, 0]], ["tail1", 0, [-.7, 1.05, 0]], ["tail2", 4, [-.93, .82, 0]]];
  for (const [n, k] of [["L", -1], ["R", 1]] as const) { const b = bones.length; bones.push(["leg" + n, 0, [-.46, .97, k * .11]], ["shin" + n, b, [-.38, .66, k * .13]], ["foot" + n, b + 1, [-.63, .37, k * .13]]); } for (const [n, k] of [["L", -1], ["R", 1]] as const) { const b = bones.length; bones.push(["arm" + n, 1, [.42, .96, k * .11]], ["fore" + n, b, [.34, .65, k * .13]], ["paw" + n, b + 1, [.4, .22, k * .13]]); }
  const DARK = C(0x38342f), GREY = C(0x857d70), PALE = C(0xc6b79a), fur = (a: number, q: THREE.Vector3) => GREY.clone().lerp(DARK, ramp(1.25, .5, a + (noise(q.x * 5, q.y * 5) - .5) * .7) * .9).lerp(PALE, ramp(1.7, 2.4, a) * .8).multiplyScalar(.72 + noise(q.x * 16, q.y * 16 + q.z * 9) * .5), coat: ColorFn = (_t, a, q) => fur(a, q);
  const follow: Geo["skin"] = v => chain(v.x, 0, [0, .3, 1], [.56, .16, 2], [.95, .07, 3]); g.skin = follow;
  const at = g.loft([[-.76, 1.03, 0, .05, .06], [-.64, 1.04, 0, .15, .17], [-.42, 1.02, 0, .18, .22], [-.1, 1.01, 0, .17, .21], [.18, .97, 0, .225, .3], [.44, .98, 0, .25, .34], [.62, 1.07, 0, .225, .31], [.76, 1.2, 0, .19, .24], [.9, 1.33, 0, .155, .17], [1, 1.39, 0, .09, .1]], coat, { n: 16, s: 5, bump: .02 });
  const tuft = (t: number, a: number, w: number, l: number, out: number) => { const q = at(t, a), aa = a > Math.PI ? 6.283 - a : a; g.card(q.p.addScaledVector(q.n, -.015), q.t.multiplyScalar(-1).addScaledVector(q.n, out).normalize(), q.n, w, l, fur(aa, q.p).multiplyScalar(rr(.82, 1.25))); };
  for (let i = 0; i < 520; i++) { const a = R() * 6.283, t = .06 + R() * .62; if (Math.abs(a - Math.PI) > .5) tuft(t, a, .085, rr(.1, .17), .12); } for (let i = 0; i < 380; i++) tuft(.62 + R() * .3, R() * 6.283, .12, rr(.2, .34), .36); // short on the back, long around the neck
  g.skin = v => chain(-v.y, 4, [-.82, .12, 5]); const tl = g.loft([[-.68, 1.05, 0, .05, .05], [-.82, .95, 0, .07, .07], [-.94, .79, 0, .09, .09], [-1.02, .6, 0, .085, .085], [-1.05, .44, 0, .03, .03]], (_t, _a, q) => fur(q.y < .58 ? .3 : 1.4, q), { up: [1, 0, 0], n: 9, s: 4 }); for (let i = 0; i < 170; i++) { const t = .05 + R() * .93, q = tl(t, R() * 6.283); g.card(q.p, q.t.addScaledVector(q.n, .28).normalize(), q.n, .08, rr(.12, .2), fur(t > .72 ? .2 : rr(.9, 1.8), q.p).multiplyScalar(rr(.85, 1.2))); }
  const limb: ColorFn = (_t, a, q) => GREY.clone().lerp(PALE, ramp(.95, .5, q.y) * .55 + (a > 1.6 ? .15 : 0)).multiplyScalar(.7 + noise(q.x * 14, q.y * 14) * .5);
  for (const [k, B, F] of [[-1, 6, 12], [1, 9, 15]] as const) { const z = k * .13;
    g.skin = v => v.y > .84 ? [B, 0, .8 * ramp(.84, 1.08, v.y)] : chain(-v.y, B, [-.66, .07, B + 1], [-.37, .05, B + 2]); g.loft([[-.47, 1.06, z * .7, .09, .17], [-.44, .86, z, .115, .185], [-.4, .67, z, .08, .12], [-.52, .5, z, .052, .068], [-.63, .37, z, .044, .06], [-.61, .22, z, .041, .047], [-.58, .07, z, .045, .05]], limb, { up: [1, 0, 0], n: 10, s: 4 }); g.blob(-.55, .045, z, .09, .05, .068, 0x857a68, 7); for (let i = 0; i < 26; i++) g.card(V3(-.5 + rr(-.13, .1), rr(.7, .98), z + k * .09), V3(-.45, -1, 0).normalize(), V3(0, .2, k), .08, rr(.1, .16), fur(rr(1.2, 1.9), V3(i, 1, 1)));
    g.skin = v => v.y > .84 ? [F, 1, .8 * ramp(.84, 1.08, v.y)] : chain(-v.y, F, [-.65, .07, F + 1], [-.22, .05, F + 2]); g.loft([[.43, 1.05, z * .7, .08, .14], [.4, .84, z, .09, .12], [.36, .65, z, .066, .085], [.39, .44, z, .05, .056], [.4, .22, z, .044, .048], [.4, .07, z, .046, .05]], limb, { up: [1, 0, 0], n: 10, s: 4 }); g.blob(.43, .045, z, .09, .05, .068, 0x857a68, 7);
    for (const [x, b] of [[-.48, B + 2], [.5, F + 2]] as const) { g.skin = () => [b, b, 0]; for (const d of [-.03, .03]) g.stick([x, .04, z + d], [x + .035, .015, z + d], .012, .004, 0x14100d, 4); } }
  if (band) { g.skin = follow; g.loft([[.6, 1.04, 0, .29, .37], [.7, 1.13, 0, .27, .33]], band, { n: 14, s: 1, bump: 0 }); g.loft([[.72, 1.15, 0, .265, .32], [.76, 1.19, 0, .25, .29]], 0xe8d8b0, { n: 14, s: 1, bump: 0 }); }
  g.skin = () => [3, 3, 0]; const face: ColorFn = (_t, a, q) => GREY.clone().lerp(DARK, a < .75 ? .6 : 0).lerp(PALE, ramp(1.15, 1.75, a) * (q.x > 1.1 ? .9 : .7)).multiplyScalar(.78 + noise(q.x * 18, a * 8) * .4);
  g.loft([[.8, 1.36, 0, .12, .13], [.93, 1.41, 0, .175, .165], [1.05, 1.405, 0, .16, .145], [1.13, 1.36, 0, .108, .112], [1.24, 1.33, 0, .088, .094], [1.33, 1.325, 0, .076, .08], [1.375, 1.325, 0, .035, .04]], face, { n: 14, s: 4, bump: .008 }); g.blob(1.372, 1.375, 0, .036, .034, .044, 0x0a0706, 7); lips(g, [1.1, 1.285, .11], [1.36, 1.28, .05], .012); eyes(g, 1.105, 1.44, .105, .025, 0xe8a828, 0x221e1a);
  for (const k of [1, -1]) { g.loft([[.93, 1.52, k * .1, .07, .035], [.91, 1.62, k * .118, .055, .026], [.895, 1.71, k * .128, .008, .008]], 0x37312b, { up: [1, 0, 0], n: 8, s: 3, bump: 0 }); g.loft([[.96, 1.54, k * .102, .038, .012], [.935, 1.65, k * .122, .01, .005]], 0xa89078, { up: [1, 0, 0], n: 6, s: 1, bump: 0 }); for (let i = 0; i < 40; i++) g.card(V3(rr(.84, 1.03), rr(1.24, 1.46), k * .14), V3(-.8, rr(-.7, .1), k * .55).normalize(), V3(.3, 0, k).normalize(), .08, rr(.13, .22), PALE.clone().lerp(GREY, R()).multiplyScalar(rr(.8, 1.1))); }
  return { parts: [{ name: "mesh", geo: g.build(), at: [0, 0, 0] }], bones, scale: 1.06 };
}
/** What is left of a felled tree, with a small shoot that shows it will grow back. */
function stump(): Model { const g = new Geo(); g.loft([[0, -.1, 0, .44, .42], [.02, .1, 0, .3, .28], [.02, .34, 0, .25, .24], [.02, .36, 0, .02, .02]], (t, a, q) => t > .68 ? C(0xc89a62).multiplyScalar(.75 + .4 * Math.abs(Math.sin(Math.hypot(q.x - .02, q.z) * 40))) : C(0x54463a).multiplyScalar(.55 + noise(a * 5, q.y * 4) * .95), { up: [1, 0, 0], n: 11, s: 4, bump: .02 }); return one(g); }
function shoot(): Model { const g = new Geo(); g.stick([0, 0, 0], [.02, .5, 0], .025, .012, 0x5c6a34, 5); for (let i = 0; i < 14; i++) { const a = i * 2.4, y = .18 + i * .027; g.card(V3(0, y, 0), V3(Math.cos(a), .5, Math.sin(a)).normalize(), V3(-Math.cos(a) * .4, 1, 0).normalize(), .13, rr(.2, .3), leaf(rr(.1, .7))); } return one(g); }
/** A small field: dug rows, and grain that grows taller as it gets ready. */
function farm(): Model {
  const g = new Geo(), crop = new Geo(); g.born = v => .05 + (v.z + 1.9) / 3.8 * .85; crop.born = 0; for (let j = 0; j < 7; j++) { const z = -1.5 + j * .5, k: number[][] = [], half = Math.sqrt(1.95 ** 2 - z * z) * .98; for (let i = 0; i <= 6; i++) k.push([-half + half * i / 3, .03 + R() * .03, z, i % 6 ? .19 : .06, i % 6 ? .13 : .04]); g.loft(k, (_t, a, q) => C(a < 1 ? 0x6a4a30 : 0x3e2a1c).multiplyScalar(.65 + noise(q.x * 6, q.z * 9) * .7), { n: 7, s: 3, bump: .03 });
    for (let x = -half + .15; x < half - .1; x += .125) { const h = rr(.75, 1.05), X = x + rr(-.04, .04), Z = z + rr(-.07, .07), lean = V3(rr(-.16, .16), 1, rr(-.1, .1)).normalize(), top = V3(X, .1, Z).addScaledVector(lean, h * .78); crop.card(V3(X, .08, Z), lean, V3(rr(-.5, .5), .7, .7).normalize(), .05, h * .9, C(0x8a8a3c).multiplyScalar(rr(.75, 1.15))); crop.card(top, lean.clone().add(V3(rr(-.4, .4), 0, 0)).normalize(), V3(0, .6, .8), .13, .34, C(0xdcae4c).multiplyScalar(rr(.8, 1.15))); if (R() < .5) crop.card(V3(X, .1, Z), V3(rr(-1, 1), .9, rr(-.3, .3)).normalize(), V3(0, .8, .6), .09, .42, C(0x6e7c34).multiplyScalar(rr(.8, 1.2))); } }
  for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283 + rr(-.1, .1), r = 2.02; g.blob(Math.cos(a) * r, .05, Math.sin(a) * r, rr(.12, .2), rr(.08, .13), rr(.12, .18), 0x7c766a, 6); }
  return { parts: [{ name: "body", geo: g.build(), at: [0, 0, 0] }, { name: "crop", geo: crop.build(), at: [0, 0, 0] }], scale: 1 };
}
/** A flying reptile. It has no legs to walk on here: it always flies. */
function pteranodon(band = 0): Model {
  const g = new Geo(), bones: Bone[] = [["body", -1, [0, 0, 0]], ["neck", 0, [.35, .06, 0]], ["head", 1, [.72, .24, 0]], ["wingL", 0, [.16, .05, -.13]], ["tipL", 3, [.22, .05, -1.35]], ["wingR", 0, [.16, .05, .13]], ["tipR", 5, [.22, .05, 1.35]]], F: ColorFn = (_t, a, q) => C(a < 1.4 ? 0x6e5c48 : 0xd0c0a0).multiplyScalar(.7 + noise(q.x * 12, q.z * 12 + q.y * 9) * .55);
  g.skin = v => chain(v.x, 0, [.35, .1, 1], [.7, .06, 2]); g.loft([[-.55, .02, 0, .02, .02], [-.3, .02, 0, .1, .1], [.1, .03, 0, .15, .16], [.35, .07, 0, .1, .11], [.6, .18, 0, .07, .075], [.75, .25, 0, .08, .09], [.92, .24, 0, .06, .075], [1.25, .17, 0, .03, .045], [1.75, .07, 0, .006, .01]], F, { n: 9, s: 4 });
  if (band) g.loft([[.4, .09, 0, .115, .125], [.52, .14, 0, .1, .11]], band, { n: 9, s: 1, bump: 0 });
  g.skin = () => [2, 2, 0]; g.loft([[.86, .32, 0, .03, .05], [.6, .48, 0, .025, .07], [.3, .62, 0, .018, .05], [.05, .7, 0, .005, .01]], t => C(0xc85a24).lerp(C(0x5a2414), t), { n: 7, s: 3, bump: 0 }); lips(g, [.86, .2, .06], [1.7, .07, .008], .007); eyes(g, .86, .28, .062, .022, 0xe0a030, 0x4a3a2a);
  for (const [k, W] of [[-1, 3], [1, 5]] as const) { g.skin = v => chain(Math.abs(v.z), W, [1.35, .12, W + 1]); const M: ColorFn = (_t, _a, q) => C(0x8a6a48).lerp(C(0x4e3826), Math.min(1, Math.abs(q.z) / 2.8)).multiplyScalar(.75 + noise(q.x * 9, q.z * 5) * .5);
    g.loft([[-.12, .03, k * .1, .4, .012], [-.02, .05, k * .7, .3, .012], [.03, .05, k * 1.35, .24, .012], [-.25, .04, k * 2.1, .15, .01], [-.62, .02, k * 2.85, .02, .006]], M, { up: [0, 1, 0], n: 10, s: 5, bump: 0 }); g.stick([.2, .06, k * .12], [.27, .07, k * 1.35], .042, .032, 0x6a543c); g.stick([.27, .07, k * 1.35], [-.58, .03, k * 2.85], .03, .008, 0x5a4632);
    g.skin = () => [0, 0, 0]; g.stick([-.4, 0, k * .07], [-.85, -.06, k * .14], .035, .014, 0x5a4a38, 5); }
  return { parts: [{ name: "mesh", geo: g.build(), at: [0, 0, 0] }], bones, scale: 1.2 };
}

/** Everything the game can draw. The asset viewer lists whatever is in here. A model is only built when it is first needed. */
export function makeModels(): Record<string, Model> {
  const lazy: Record<string, Model> = {}, add = (name: string, make: () => Model) => { let m: Model | undefined; Object.defineProperty(lazy, name, { enumerable: true, get: () => m ??= make() }); };
  const baby = raptor(0xb09c74, 0x5a4a36, 0xd8c8a4, 0x9a6c40);
  Object.assign(lazy, {
    girl: person(0xb08a58, 0x3a2216, 0xb07c56, "bare", 0, true), boy: person(0x6a4a30, 0x1c1512, 0xa47250, "bare"), foeGirl: person(0x54565a, 0x14100e, 0x94664a, "bare", 0, true), foeBoy: person(0x3e4044, 0x0e0b0a, 0x8c6044, "bare"),
    gatherer: person(0xa57c4c, 0x3a2216, 0xb07c56, "none", 0, true), hunter: person(0x5e4028, 0x1c1512, 0x9c6a48, "spear"),
    foeGatherer: person(0x4a4c50, 0x14100e, 0x94664a, "none", 0xb01c1c, true), foeHunter: person(0x34363a, 0x0e0b0a, 0x8c6044, "spear", 0xc41e1e),
    // the fur shows the job: light for gatherers, dark for hunters
    raptor: raptor(0x9a7a54, 0x35291f, 0xccb890, 0xa84428, 0xe8a030), foeRaptor: raptor(0x5a5450, 0x1c1816, 0x8c8478, 0x8c1818, 0xb01c1c), wildRaptor: raptor(0x7c7048, 0x2c2a1c, 0xb0a47c, 0x4c6a70), baby: { ...baby, scale: .48 },
    tree0: tree(), tree1: tree(), tree2: treefern(), tree3: treefern(), berry: berry(), rock0: rock(1.05), rock1: rock(1.15), fern: fern(),
    fire: campfire(), hut: hut(0xc87828), foeHut: hut(0x9c1e1e), pen: pen(0xc87828), nest: nest(), egg: egg(),
  }); for (const [name, make] of Object.entries({ trike: triceratops, galli: gallimimus, para: parasaurolophus, anky: ankylosaurus, theri: therizinosaurus, ptera: pteranodon, dryo: dryosaurus, rex: tyrannosaurus, boa: titanoboa, wolf: direwolf })) { add(name, () => make()); add(name + "Tame", () => make(0xf08a2c)); add(name + "Foe", () => make(0xb01c1c)); }
  for (const c of ["", "C"]) for (const a of ["", "A"]) { if (c + a) { add("gatherer+" + c + a, () => person(0xa57c4c, 0x3a2216, 0xb07c56, "none", 0, true, c + a)); add("gathererMan+" + c + a, () => person(0xa57c4c, 0x1c1512, 0x9c6a48, "none", 0, false, c + a)); } for (const s of ["", "S"]) if (c + a + s) { add("hunter+" + c + a + s, () => person(0x5e4028, 0x1c1512, 0x9c6a48, "spear", 0, false, c + a + s)); add("foeHunter+" + c + a + s, () => person(0x34363a, 0x0e0b0a, 0x8c6044, "spear", 0xc41e1e, false, c + a + s)); add("hunterWoman+" + c + a + s, () => person(0x5e4028, 0x3a2216, 0xb07c56, "spear", 0, true, c + a + s)); add("foeHunterWoman+" + c + a + s, () => person(0x34363a, 0x14100e, 0x94664a, "spear", 0xc41e1e, true, c + a + s)); } }
  add("gathererMan", () => person(0xa57c4c, 0x1c1512, 0x9c6a48, "none")); add("hunterWoman", () => person(0x5e4028, 0x3a2216, 0xb07c56, "spear", 0, true)); add("foeGathererMan", () => person(0x4a4c50, 0x0e0b0a, 0x8c6044, "none", 0xb01c1c)); add("foeHunterWoman", () => person(0x34363a, 0x14100e, 0x94664a, "spear", 0xc41e1e, true));
  add("tower", () => tower(0xc87828)); add("foeTower", () => tower(0x9c1e1e)); add("carcass", carcass); add("saddle", saddle); add("rexTrophy", () => trophy(false)); add("boaTrophy", () => trophy(true)); add("coil", coil); add("stump", stump); add("shoot", shoot); add("farm", farm); add("wall", wall); add("gate", () => gate(0xc87828)); add("foeGate", () => gate(0x9c1e1e)); return lazy;
}
