// Draws the world small, then blows it up into chunky pixels with stepped light and dark edges.
import * as THREE from "three";
import { Sim, SIZE, PLAYER, ENEMY, WILD, RADIUS, isUnit, isBuilding, type Ent } from "./sim.ts";
import { K } from "./constants.ts";
import { settings } from "./settings.ts";
import { makeModels, material, twoSided, noise, assemble, buildable } from "./models.ts";
import { posePerson, poseRaptor, still, beat, HIT, type Motion, type Work } from "./rig.ts";

const C = (c: number) => new THREE.Color(c);
const HEART = [[-3, -9, 2, 2], [1, -9, 2, 2], [-4, -8, 8, 2], [-3, -6, 6, 1], [-2, -5, 4, 1], [-1, -4, 2, 1]] as const;
type Look = { root: THREE.Group; parts: Record<string, THREE.Object3D>; model: string; m: Motion; unit: boolean; beat: number; prog: number; site?: ReturnType<typeof buildable>; dead?: number; coat?: THREE.MeshLambertMaterial; fade?: THREE.MeshLambertMaterial; x: number; z: number; px: number; pz: number; dir: number; step: number; egg?: THREE.Mesh; ring?: THREE.Mesh; eggs: THREE.Mesh[]; flash: number };
const POST = {
  vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
  fragmentShader: `varying vec2 v;uniform sampler2D c,d;uniform vec2 s;uniform float range,expo;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 p=(floor(v*s)+.5)/s;vec3 a=pow(aces(texture2D(c,p).rgb*expo),vec3(1./2.2));
float L=dot(a,vec3(.3,.59,.11)),g=pow(L,.6);vec2 q=mod(floor(v*s),2.);float b=(q.x<.5?(q.y<.5?-.375:.375):(q.y<.5?.125:-.125));
float n=14.,k=max(floor(g*n+b*.55+.5)/n,.05);a*=clamp(pow(k,1./.6)/max(L,.01),.4,1.9);
float z=texture2D(d,p).r,e=0.;vec2 o=1./s;e=max(e,z-texture2D(d,p+vec2(o.x,0.)).r);e=max(e,z-texture2D(d,p-vec2(o.x,0.)).r);e=max(e,z-texture2D(d,p+vec2(0.,o.y)).r);e=max(e,z-texture2D(d,p-vec2(0.,o.y)).r);
if(e*range>.85)a=a*.45+vec3(.02,.015,.025);
gl_FragColor=vec4(floor(a*31.+.5)/31.,1.);}`,
};

export class View {
  gl: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 120);
  over: HTMLCanvasElement; g2: CanvasRenderingContext2D; models = makeModels(); looks = new Map<number, Look>();
  W = 640; H = 360; pixel = 2; zoom = 22; cx = 14; cz = 58; selected = new Set<number>(); hover = 0;
  private rt: THREE.WebGLRenderTarget; private post: THREE.ShaderMaterial; private quad = new THREE.Scene(); private qcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private sun = new THREE.DirectionalLight(); private sky = new THREE.HemisphereLight(); private fires: THREE.PointLight[] = []; private flames: THREE.InstancedMesh; private land?: THREE.Group;
  private faded = material.clone(); private frame = 0; private shots: { a: THREE.Vector3; b: THREE.Vector3; t: number; m: THREE.Mesh }[] = []; private puffs: { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; c: string; g?: number; size?: number; heart?: boolean; smoke?: number }[] = []; private words: { x: number; z: number; t: number; s: string; c: string }[] = []; private rings: { x: number; z: number; t: number; c: string; r: number }[] = []; private cuts: { x: number; z: number; t: number; a: number }[] = []; private jolt = 0; private fume = 0; private alarm = 9;
  ghost?: { mesh: THREE.Group; ok: boolean; kind: string }; night = 0; get calm() { return settings.calm; } onWork?: (w: Work, x: number, z: number) => void;

  constructor(canvas: HTMLCanvasElement, over: HTMLCanvasElement, public sim: Sim) {
    this.over = over; this.g2 = over.getContext("2d")!; this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" }); this.gl.setPixelRatio(1); this.gl.info.autoReset = false;
    this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.BasicShadowMap; this.scene.background = C(0x0a100e); twoSided(this.faded); this.faded.alphaHash = true; this.faded.opacity = .38;
    this.rt = new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.rt.depthTexture = new THREE.DepthTexture(64, 64);
    this.post = new THREE.ShaderMaterial({ ...POST, uniforms: { c: { value: this.rt.texture }, d: { value: this.rt.depthTexture }, s: { value: new THREE.Vector2() }, range: { value: 119 }, expo: { value: 1 } }, depthTest: false, depthWrite: false }); this.quad.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post));
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.bias = -.002; this.sun.shadow.normalBias = .05; this.scene.add(this.sun, this.sun.target, this.sky);
    for (let i = 0; i < 2; i++) { const l = new THREE.PointLight(0xff8a3c, 10, 13, 1.5); this.fires.push(l); this.scene.add(l); }
    this.flames = new THREE.InstancedMesh(new THREE.CircleGeometry(.5, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }), 140); this.flames.frustumCulled = false; this.scene.add(this.flames);
    this.resize(); this.reset(sim);
  }
  reset(sim: Sim) { this.sim = sim; for (const [id, l] of this.looks) this.drop(id, l); this.selected.clear(); this.puffs = []; this.words = []; this.rings = []; this.cuts = []; this.jolt = 0; this.alarm = 9; if (this.land) this.scene.remove(this.land); this.land = this.makeLand(); this.scene.add(this.land); const f = sim.fire(PLAYER)!; this.cx = f.x; this.cz = f.z; }
  resize() {
    const d = devicePixelRatio || 1, w = Math.round(innerWidth * d), h = Math.round(innerHeight * d); this.pixel = Math.max(2, Math.round(Math.min(h, w * .8) / 360)); this.W = Math.ceil(w / this.pixel); this.H = Math.ceil(h / this.pixel);
    this.gl.setSize(this.W, this.H, false); this.rt.setSize(this.W, this.H); this.post.uniforms.s!.value.set(this.W, this.H); this.over.width = this.W; this.over.height = this.H; for (const c of [this.gl.domElement, this.over]) { c.style.width = this.W * this.pixel / d + "px"; c.style.height = this.H * this.pixel / d + "px"; }
  }

  // ---- ground, water, grass
  private makeLand() {
    const g = new THREE.Group(), s = this.sim, N = SIZE * 16, cv = document.createElement("canvas"); cv.width = cv.height = N; const cx = cv.getContext("2d")!, im = cx.createImageData(N, N), hx = (c: number) => [c >> 16 & 255, c >> 8 & 255, c & 255], o = s.seed % 97;
    const gr = [0x3a4728, 0x475531, 0x55643a, 0x657442, 0x77834c].map(hx), di = [0x4a3a2c, 0x5e4a37, 0x725c44, 0x876e52, 0x9a8162].map(hx), wa = [0x1c3a44, 0x24505c, 0x2f6670, 0x428088, 0x6fa8a4].map(hx);
    const wet = (x: number, z: number) => { let m = 0; const i = Math.floor(x - .5), j = Math.floor(z - .5), u = x - .5 - i, v = z - .5 - j; for (const [a, b, w] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]] as const) if (s.grid[Math.min(SIZE - 1, Math.max(0, j + b)) * SIZE + Math.min(SIZE - 1, Math.max(0, i + a))] === 1) m += w; return m; };
    const spots = s.list(e => e.kind === "fire" || e.kind === "nest"), dirt = (x: number, z: number) => { let d = 1.65 - noise(x * .2 + 50 + o, z * .2 + 7) * 1.05; for (const e of spots) d = Math.min(d, Math.hypot(x - e.x, z - e.z) / (e.kind === "fire" ? 6 : 2.6) + (noise(x * 1.4, z * 1.4) - .5) * .7); return d; };
    const mask = new Uint8Array(N * N >> 4);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i / 16, z = j / 16, f = noise(x * 3 + 7, z * 4), n = noise(x * .55 + o, z * .8) * .55 + f * .45 + ((i * 7 + j * 13) % 5 - 2) * .02, w = wet(x, z) + (f - .5) * .35; let c: number[], land = 1; if (w > .5) { c = wa[Math.max(0, Math.min(4, (w > .62 ? noise(x * 1.2, z * 5 + o) * 6 - 1.2 : 3.4) | 0))]!; land = 0; } else if (w > .22 || dirt(x, z) + (f - .5) * .5 < .92) { c = di[Math.max(0, Math.min(4, (n * 7 - 1.1) | 0))]!; land = 0; } else c = gr[Math.max(0, Math.min(4, (n * 7.2 - 1.2) | 0))]!; const k = (j * N + i) * 4; im.data[k] = c[0]!; im.data[k + 1] = c[1]!; im.data[k + 2] = c[2]!; im.data[k + 3] = 255; if (land && !(i & 3) && !(j & 3)) mask[(j >> 2) * (N >> 2) + (i >> 2)] = 1; }
    cx.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(cv); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.repeat.set(3, 3); t.offset.set(-1, -1); const m = new THREE.Mesh(new THREE.PlaneGeometry(SIZE * 3, SIZE * 3).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: t })); m.position.set(SIZE / 2, 0, SIZE / 2); m.receiveShadow = true; g.add(m); // the ground carries on past the map, so there is never an empty edge
    // grass in square patches, so patches off screen cost nothing
    let sd = 7; const R = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, blade = new THREE.BufferGeometry(); blade.setAttribute("position", new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, 0, 1, 0], 3)); blade.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); const gm = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), O = new THREE.Object3D(), cols = [0x748044, 0x5c6e38, 0x8c9450, 0x4a5c30, 0xa09a58].map(C), Q = 12;
    for (let J = 0; J < SIZE; J += Q) for (let I = 0; I < SIZE; I += Q) { const im = new THREE.InstancedMesh(blade, gm, 1300); let n = 0; for (let k = 0; k < 420; k++) { const x = I + R() * Q, z = J + R() * Q; if (!mask[(z * 4 | 0) * (N >> 2) + (x * 4 | 0)] || noise(x * .9 + 3, z * .9) < .4) continue; const hh = .12 + R() * .24; for (let b = 0; b < 3; b++) { O.position.set(x + (R() - .5) * .25, 0, z + (R() - .5) * .12); O.rotation.set(-.35, 0, (R() - .5) * .9); O.scale.set(.06 + R() * .04, hh, 1); O.updateMatrix(); im.setMatrixAt(n, O.matrix); im.setColorAt(n++, cols[R() * 5 | 0]!); } } im.count = n; im.receiveShadow = true; im.computeBoundingSphere(); g.add(im); }
    const fm = this.models.fern!.parts[0]!.geo; for (let k = 0; k < 170; k++) { const x = 2 + R() * (SIZE - 4), z = 2 + R() * (SIZE - 4); if (!s.free(x, z) || !mask[(z * 4 | 0) * (N >> 2) + (x * 4 | 0)] || spots.some(e => Math.hypot(e.x - x, e.z - z) < 7)) continue; const f = new THREE.Mesh(fm, material); f.position.set(x, 0, z); f.rotation.y = R() * 6; f.scale.setScalar(.7 + R() * .6); f.castShadow = f.receiveShadow = true; g.add(f); }
    return g;
  }

  // ---- things
  private modelName(e: Ent) { const foe = e.team === ENEMY; switch (e.kind) { case "gatherer": return foe ? "foeGatherer" : "gatherer"; case "child": return e.girl ? (foe ? "foeGirl" : "girl") : foe ? "foeBoy" : "boy"; case "hunter": return foe ? "foeHunter" : "hunter"; case "raptor": return e.team === WILD ? "wildRaptor" : foe ? "foeRaptor" : "raptor"; case "tree": return "tree" + e.variant % 4; case "rock": return "rock" + e.variant % 2; case "hut": return foe ? "foeHut" : "hut"; default: return e.kind; } }
  make(name: string) { return assemble(this.models[name]!); }
  private look(e: Ent): Look { const model = this.modelName(e), l: Look = { ...this.make(model), model, x: e.x, z: e.z, px: e.x, pz: e.z, dir: -e.dir, step: 0, m: still(e.id), unit: isUnit(e), beat: 0, prog: e.progress, eggs: [], flash: 0 }; if (!isUnit(e)) l.root.rotation.y = isBuilding(e) ? 0 : e.variant; if (e.kind === "tree") l.root.scale.multiplyScalar(.85 + (e.variant % 30) / 100); if (e.kind === "raptor" || e.kind === "baby") { l.root.scale.multiplyScalar(e.genes.size); if (e.genes.tint) { l.coat = twoSided(material.clone()) as THREE.MeshLambertMaterial; l.coat.color.setRGB(1, 1, 1).lerp(e.genes.tint > 0 ? new THREE.Color(1.75, .82, .5) : new THREE.Color(.62, .8, 1.15), Math.abs(e.genes.tint) * .75); this.skinOf(l).material = l.coat; } } this.scene.add(l.root); this.looks.set(e.id, l); return l; }
  /** Remember where everything was before the next step, so movement can be drawn smoothly. */
  before() { for (const [id, l] of this.looks) { const e = this.sim.get(id); if (e) { l.px = e.x; l.pz = e.z; } } }
  private updateLooks(alpha: number, dt: number) {
    const s = this.sim; for (const [id, l] of this.looks) if (!s.get(id) && !this.dying(l, dt)) this.drop(id, l);
    for (const e of s.ents.values()) {
      let l = this.looks.get(e.id); if (l && l.model !== this.modelName(e)) { this.drop(e.id, l); l = undefined; } l ??= this.look(e);
      if (e.kind === "nest" || e.kind === "fire" || e.kind === "pen") { while (l.eggs.length > e.eggs.length) l.root.remove(l.eggs.pop()!); while (l.eggs.length < e.eggs.length) { const q = new THREE.Mesh(this.models.egg!.parts[0]!.geo, material), a = l.eggs.length * 2.1 + .8, r = e.kind === "nest" ? .34 : 1.5; q.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); if (e.kind === "pen") { q.position.set(-.5, .05, -.5); q.scale.setScalar(1.35); } q.castShadow = true; l.root.add(q); l.eggs.push(q); } if (e.kind !== "nest" && !this.calm) l.eggs.forEach((q, i) => { q.rotation.z = (e.eggs[i] ?? 99) < 6 ? Math.sin(s.t * 18 + i) * .22 : 0; }); }
      if (isBuilding(e)) { l.root.position.set(e.x, 0, e.z); this.raise(l, e.progress, dt); continue; }
      if (!isUnit(e)) { l.root.position.set(e.x, 0, e.z); if (e.kind === "berry") l.root.scale.setScalar(.55 + .45 * e.left / 120); continue; }
      l.x = l.px + (e.x - l.px) * alpha; l.z = l.pz + (e.z - l.pz) * alpha; l.root.position.set(l.x, 0, l.z); let d = -e.dir - l.dir; d = Math.atan2(Math.sin(d), Math.cos(d)); l.dir += d * Math.min(1, dt * 12); l.root.rotation.y = l.dir; l.flash = Math.max(0, l.flash - dt);
      if (e.kind === "child") l.root.scale.setScalar(.62 + .36 * Math.min(1, e.age / K.childGrow));
      if ((e.order === "family" || e.order === "breed") && !e.moving && e.id < e.mate && Math.random() < dt * 2.5) { const t = this.sim.get(e.target); if (t) this.puffs.push({ x: t.x + (Math.random() - .5) * 1.4, y: t.kind === "hut" ? 3.4 : 1.6, z: t.z, vx: (Math.random() - .5) * .5, vy: 1, vz: 0, g: .1, life: 1.3, c: "#ff9c9c", heart: true }); }
      this.animate(e, l, dt);
      if (e.hasEgg !== !!l.egg) { if (e.hasEgg) { l.egg = new THREE.Mesh(this.models.egg!.parts[0]!.geo, material); l.egg.position.set(.36, -.12, 0); l.parts.body!.add(l.egg); } else { l.egg!.removeFromParent(); l.egg = undefined; } }
      const want = this.selected.has(e.id) || e.team === ENEMY; if (want && !l.ring) { const r = RADIUS[e.kind] * 1.35, foe = e.team === ENEMY; l.ring = new THREE.Mesh(foe ? new THREE.RingGeometry(r - .09, r, 4) : new THREE.RingGeometry(r - .09, r, 18), new THREE.MeshBasicMaterial({ color: foe ? 0xd02818 : 0xffe9a8 })); l.ring.rotation.x = -Math.PI / 2; l.ring.position.y = .04; this.scene.add(l.ring); l.root.addEventListener("removed", () => l!.ring && this.scene.remove(l!.ring)); } else if (!want && l.ring) { this.scene.remove(l.ring); l.ring = undefined; } l.ring?.position.set(l.x, .04, l.z);
    }
  }
  private animate(e: Ent, l: Look, dt: number) {
    const m = l.m, raptor = e.kind === "raptor" || e.kind === "baby", slide = (now: number, to: number, k: number) => now + (to - now) * Math.min(1, dt * k); m.t = this.sim.t; m.armed = e.kind === "hunter";
    m.move = slide(m.move, e.moving ? 1 : 0, 11); if (m.move > .02) m.phase += dt * this.sim.speed(e) * (raptor ? (e.kind === "baby" ? 5.6 : 2.7) / e.genes.size : e.kind === "child" ? 5 : 3.4) * Math.max(.4, m.move);
    const on = !e.moving && !e.path.length && !e.wind, g = this.sim.get(e.target)?.kind, work: Work = !on ? "" : e.order === "gather" ? (g === "tree" ? "chop" : g === "rock" ? "mine" : g ? "pick" : "") : e.order === "build" ? "build" : e.order === "tame" ? "tame" : e.order === "steal" ? "pick" : ""; if (work) m.work = work; m.busy = slide(m.busy, work ? 1 : 0, 9); m.hold = slide(m.hold, e.hasEgg ? 1 : 0, 10);
    m.wind = e.wind > 0 ? 1 - e.wind / K.windUp : 0; m.since = e.wind > 0 || !e.cool ? 9 : Math.max(0, K.attackEvery - K.windUp - e.cool); l.flash = Math.max(0, l.flash - dt * 4); m.flinch = l.flash;
    const c = beat(m); if (work && work !== "tame" && l.beat < HIT && c >= HIT) this.onWork?.(work, l.x, l.z); if (work && work !== "pick" && work !== "tame" && l.beat < HIT && c >= HIT) this.chips(l.x + Math.cos(e.dir) * .9, l.z + Math.sin(e.dir) * .9, work === "mine" ? ["#b0aaa0", "#7a756c"] : work === "chop" ? ["#c89a62", "#6e8a3c"] : ["#c8b088", "#8a6a48"], 4, work === "chop" ? 1.1 : .5); l.beat = c;
    const foot = Math.floor(m.phase / Math.PI); if (foot !== l.step) { l.step = foot; if (m.move > .6 && !this.calm) for (let i = 0; i < (e.kind === "raptor" ? 3 : 1); i++) this.puffs.push({ x: l.x + (Math.random() - .5) * .4, y: .08, z: l.z + (Math.random() - .5) * .3, vx: -Math.cos(e.dir) * .5, vy: .5, vz: -Math.sin(e.dir) * .5, g: .8, life: .3 + Math.random() * .25, c: "#a58a66", size: 2, smoke: .5 }); } // dust from their feet
    (raptor ? poseRaptor : posePerson)(l.parts, m);
  }
  private chips(x: number, z: number, cs: string[], n: number, y = .8) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = .6 + Math.random() * 1.3; this.puffs.push({ x, y, z, vx: Math.cos(a) * v, vy: 1 + Math.random() * 1.8, vz: Math.sin(a) * v, life: .3 + Math.random() * .3, c: cs[i % cs.length]! }); } }
  private skinOf(l: Look) { return (l.parts.mesh ?? l.parts.body) as THREE.Mesh; }
  private drop(id: number, l: Look) { this.scene.remove(l.root); if (l.ring) this.scene.remove(l.ring); const k = this.skinOf(l); if (k instanceof THREE.SkinnedMesh) k.skeleton.dispose(); l.site?.paint.dispose(); l.site?.shade.dispose(); l.fade?.dispose(); l.coat?.dispose(); this.looks.delete(id); }
  /** Show a building as far as it has been built. */
  private raise(l: Look, to: number, dt: number) {
    const k = this.skinOf(l); l.prog += (to - l.prog) * Math.min(1, dt * 8); if (to >= 1 && l.prog > .996) { l.prog = 1; if (l.site) { k.material = material; k.customDepthMaterial = undefined; l.site.paint.dispose(); l.site.shade.dispose(); l.site = undefined; } return; }
    if (!l.site) { l.site = buildable(this.calm); k.material = l.site.paint; k.customDepthMaterial = l.site.shade; } l.site.p.value = l.prog * 1.05;
  }
  /** Someone fell, or a building broke. Returns false once there is nothing left to show. */
  private dying(l: Look, dt: number) {
    if (l.dead === undefined) return false; l.dead += dt; const t = l.dead, k = this.skinOf(l); if (l.ring) { this.scene.remove(l.ring); l.ring = undefined; }
    if (!l.unit) { if (t < .9 && Math.random() < dt * 40) this.chips(l.x + (Math.random() - .5) * 3, l.z + (Math.random() - .5) * 3, ["#a08a66", "#5e4a34", "#c8b088"], 3, 1); this.raise(l, 0, dt * .6); return t < 1.3; }
    const f = Math.min(1, t / .5), fall = f * f * (1 + Math.max(0, .06 * Math.sin((t - .5) * 18) * Math.exp((.5 - t) * 9))), b = l.parts, limp = Math.min(1, t / .4); l.root.rotation.set(0, l.dir, 0); l.root.rotateX((l.beat > .5 ? 1 : -1) * fall * 1.45); l.root.position.y = fall * .16;
    for (const n of ["L", "R"]) { b["leg" + n]!.rotation.z = (n === "L" ? .35 : -.15) * limp; b["shin" + n]!.rotation.z = -.5 * limp; if (b["arm" + n]) b["arm" + n]!.rotation.z = (n === "L" ? 1.1 : .5) * limp; } b.head!.rotation.z = .3 * limp;
    if (t > 1.6) { l.fade ??= twoSided((l.coat ?? material).clone()) as THREE.MeshLambertMaterial; l.fade.alphaHash = true; l.fade.opacity = Math.max(0, 1 - (t - 1.6) / .7); k.material = l.fade; k.castShadow = false; } return t < 2.3;
  }
  effects() { // turns what happened in the rules into something to see
    for (const e of this.sim.events) {
      if (e.t === "hit" || e.t === "die") { let near: Look | undefined, d = 1; for (const [id, l] of this.looks) { if (l.dead !== undefined || (e.t === "die") === !!this.sim.get(id)) continue; const q = this.sim.get(id), g = Math.hypot((q?.x ?? l.px) - e.x, (q?.z ?? l.pz) - e.z); if (g < d) { d = g; near = l; } } if (near) { if (e.t === "die") near.dead = 0; else near.flash = 1; } }
      const n = e.t === "hit" ? 5 : e.t === "die" ? 16 : e.t === "hatch" || e.t === "tame" || e.t === "grow" || e.t === "save" ? 16 : e.t === "built" ? 22 : 0, cs = e.t === "hit" || e.t === "die" ? ["#c8432a", "#e8b070", "#7a2416"] : e.t === "tame" ? ["#ff8f9c", "#ffd0b0"] : e.t === "built" ? ["#a08a66", "#c8b088"] : ["#f4e6bc", "#ffd070"];
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 1 + Math.random() * 2; this.puffs.push({ x: e.x, y: .8, z: e.z, vx: Math.cos(a) * v, vy: 1.5 + Math.random() * 2.5, vz: Math.sin(a) * v, life: .5 + Math.random() * .4, c: cs[i % cs.length]! }); }
      const burst = (k: number, o: Partial<(typeof this.puffs)[number]>, cs: string[], wide = .8) => { for (let i = 0; i < k; i++) this.puffs.push({ x: e.x + (Math.random() - .5) * wide, y: .8 + Math.random() * .8, z: e.z + (Math.random() - .5) * wide, vx: (Math.random() - .5) * 1.4, vy: 1.2 + Math.random(), vz: (Math.random() - .5), life: .9 + Math.random() * .6, c: cs[i % cs.length]!, g: .6, ...o }); }, ring = (c: string, r: number) => { this.rings.push({ x: e.x, z: e.z, t: 0, c, r }); };
      const near = Math.abs(e.x - this.cx) < this.W / this.zoom * .6 && Math.abs(e.z - this.cz) < this.H / this.zoom, big = e.kind === "fire" || e.kind === "hut" || e.kind === "pen";
      if (e.t === "gain" && e.team === PLAYER) this.words.push({ x: e.x + (Math.random() - .5) * 1.6, z: e.z, t: 0, s: `+${e.n}`, c: e.res === "food" ? "#ff8a78" : e.res === "wood" ? "#e8b070" : "#d8d4c8" });
      if (e.t === "tame") burst(7, { heart: true }, ["#ff8f9c", "#ffb8a8"], 1.4); if (e.t === "hatch") { ring("#fff2c0", 1.8); burst(8, { vy: 2.6, g: 9, size: 3 }, ["#efe4c4", "#c8b48c"]); } if (e.t === "save") ring("#ffd070", 2.2); if (e.t === "born" || e.t === "grow") { ring("#ffe9a8", 1.4); burst(8, { g: .4, smoke: .6, size: 3 }, ["#c8b088", "#a58a66"]); }
      if (e.t === "built") { ring("#e8d8b0", 3.4); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.28; this.puffs.push({ x: e.x + Math.cos(a) * 2, y: .2, z: e.z + Math.sin(a) * 2, vx: Math.cos(a) * 2.4, vy: .7, vz: Math.sin(a) * 2.4, g: .8, life: .6 + Math.random() * .3, c: "#b09a78", size: 4, smoke: .6 }); } }
      if (e.t === "hit" && e.by === "raptor") this.cuts.push({ x: e.x, z: e.z, t: 0, a: Math.random() < .5 ? 1 : -1 }); if (e.t === "hit" && e.kind === "fire") burst(9, { vy: 3, g: 1.5 }, ["#ffd070", "#ff8a3c", "#f04a1c"], 1.2); if (near && e.t === "hit" && e.kind === "fire" && e.team === PLAYER) this.jolt = Math.max(this.jolt, .5); if (near && e.t === "die" && big) this.jolt = 1; if (e.t === "raid") this.alarm = 0;
      if (e.t === "throw") { const m = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.7, 4).rotateZ(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xb08a5c })); this.scene.add(m); this.shots.push({ a: new THREE.Vector3(e.x, 1.6, e.z), b: new THREE.Vector3(e.x2, .8, e.z2), t: 0, m }); }
    }
  }

  // ---- camera, light, frame
  draw(alpha: number, dt: number) {
    this.frame++; const a = this.W / this.zoom / 2, b = this.H / this.zoom / 2, tilt = .77; const deep = b / Math.sin(tilt), below = innerWidth <= 700 ? 7 : 2, keep = (v: number, lo: number, hi: number) => lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)); // stay on the map, with a little room for the buttons
    this.cx = keep(this.cx, a, SIZE - a); this.cz = keep(this.cz, deep, SIZE - deep + below); Object.assign(this.cam, { left: -a, right: a, top: b, bottom: -b }); this.cam.updateProjectionMatrix(); const u = 1 / this.zoom, X = Math.round(this.cx / u) * u, vz = u / Math.sin(tilt), Z = Math.round(this.cz / vz) * vz; this.cam.position.set(X, 60 * Math.sin(tilt), Z + 60 * Math.cos(tilt)); if (this.jolt > 0) { this.jolt = Math.max(0, this.jolt - dt * 2.2); if (settings.shake && !this.calm) { const j = this.jolt * this.jolt * 4; this.cam.position.x += Math.round(Math.sin(this.frame * 2.3) * j) * u; this.cam.position.z += Math.round(Math.cos(this.frame * 3.1) * j) * vz; } } this.cam.rotation.set(-tilt, 0, 0); this.cam.updateMatrixWorld();
    const day = (this.sim.t / K.dayLength + .12) % 1, n = this.night = Math.max(0, Math.min(1, Math.min((day - .55) / .1, (.97 - day) / .08))), dusk = Math.max(0, 1 - Math.abs(day - .56) / .09);
    this.sun.color.set(0xfff0dc).lerp(C(0xff9a58), dusk * .75).lerp(C(0x8fb0f0), n); this.sun.intensity = 3.5 - n * 1.9; this.sky.color.set(0xc6d6e0).lerp(C(0x7088c4), n); this.sky.groundColor.set(0x6a6046).lerp(C(0x22283a), n); this.sky.intensity = 1.9 - n * .55;
    const q = .45 * 1024 / 1024, sx = Math.round(X / q) * q, sz = Math.round(Z / q) * q, r = Math.max(a, b * 1.5) + 5; this.sun.position.set(sx - 13, 20, sz + 5); this.sun.target.position.set(sx, 0, sz); Object.assign(this.sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 60 }); this.sun.shadow.camera.updateProjectionMatrix();
    this.updateLooks(alpha, dt); this.air(dt); this.flicker(); this.fadeTrees();
    for (const s of [...this.shots]) { s.t += dt * 6; s.m.position.lerpVectors(s.a, s.b, Math.min(1, s.t)); s.m.position.y += Math.sin(Math.min(1, s.t) * 3.14) * .5; s.m.rotation.y = -Math.atan2(s.b.z - s.a.z, s.b.x - s.a.x); if (s.t > 1.3) { this.scene.remove(s.m); s.m.geometry.dispose(); this.shots.splice(this.shots.indexOf(s), 1); } }
    this.post.uniforms.expo!.value = .92; this.gl.info.reset(); this.gl.setRenderTarget(this.rt); this.gl.render(this.scene, this.cam); this.gl.setRenderTarget(null); this.gl.render(this.quad, this.qcam); this.overlay(dt);
  }
  private air(dt: number) { // smoke and sparks from the fires, and fireflies at night
    if (this.calm || dt < .001) return; this.fume += dt; if (this.fume < .09) return; this.fume = 0; const r = Math.random;
    for (const t of [PLAYER, ENEMY]) { const f = this.sim.fire(t); if (!f || Math.hypot(f.x - this.cx, f.z - this.cz) > 34) continue; this.puffs.push({ x: f.x + (r() - .5) * .5, y: 2.3, z: f.z, vx: .25 + r() * .35, vy: .9 + r() * .4, vz: 0, g: 0, life: 1.6 + r(), c: this.night > .5 ? "#59606e" : "#8d8478", size: 6, smoke: .42 }); if (r() < .4) this.puffs.push({ x: f.x + (r() - .5) * .8, y: 1.4, z: f.z, vx: (r() - .3) * .9, vy: 1.6 + r(), vz: 0, g: -.3, life: .8 + r() * .8, c: r() < .5 ? "#ffc860" : "#ff7a30", size: 2 }); }
    if (this.night > .5 && r() < .35) this.puffs.push({ x: this.cx + (r() - .5) * this.W / this.zoom, y: .5 + r() * 1.3, z: this.cz + (r() - .5) * this.H / this.zoom * 1.4, vx: (r() - .5) * .6, vy: (r() - .5) * .3, vz: (r() - .5) * .5, g: 0, life: 1.5 + r() * 1.5, c: "#d8f070", size: 2 });
  }
  private flicker() {
    const O = new THREE.Object3D(); O.quaternion.copy(this.cam.quaternion); let n = 0; [PLAYER, ENEMY].forEach((t, k) => {
      const f = this.sim.fire(t), l = this.fires[k]!; l.visible = !!f; if (!f) return; const T = this.calm ? 1 : this.sim.t; l.position.set(f.x, 2.3, f.z + .4); l.intensity = (7 + this.night * 34) * (1 + Math.sin(T * 11) * .05 + Math.sin(T * 17.3) * .04);
      for (let i = 0; i < 70; i++) { const a = (i * .618 + T * (.7 + (i % 7) * .06)) % 1, s = Math.sin(i * 12.9) , w = (1 - a) * .62 + .05, r = Math.abs(s); O.position.set(f.x + s * w + Math.sin(T * 5 + a * 6) * .1 * a, .55 + a * 1.9 * (1 - r * .45), f.z + .1 + Math.cos(i * 7.7) * w * .4); O.scale.set(.24 * (1.12 - a), .42 * (1.15 - a), 1); O.updateMatrix(); this.flames.setMatrixAt(n, O.matrix); this.flames.setColorAt(n++, C(r * .6 + a * .75 < .36 ? 0xfff2c0 : r * .5 + a * .6 < .5 ? 0xffb84a : a < .72 ? 0xf0701e : 0xb03412).multiplyScalar(1.05)); }
    }); this.flames.count = n; this.flames.instanceMatrix.needsUpdate = true; if (this.flames.instanceColor) this.flames.instanceColor.needsUpdate = true;
  }
  private fadeTrees() { // a tree turns see-through while someone stands behind it
    if (this.frame % 8) return; const u = this.sim.list(e => isUnit(e) || e.kind === "egg" || (e.kind === "nest" && e.eggs.length > 0)); for (const e of this.sim.ents.values()) { if (e.kind !== "tree") continue; const l = this.looks.get(e.id); if (!l) continue; const hide = u.some(q => Math.abs(q.x - e.x) < 1.9 && q.z < e.z + .2 && q.z > e.z - 4.6), m = hide ? this.faded : material; const k = this.skinOf(l); if (k.material !== m) k.material = m; }
  }
  screen(x: number, y: number, z: number) { const v = new THREE.Vector3(x, y, z).project(this.cam); return { x: (v.x + 1) / 2 * this.W, y: (1 - v.y) / 2 * this.H }; }
  ground(px: number, py: number) { const v = new THREE.Vector3(px / this.W * 2 - 1, 1 - py / this.H * 2, -1).unproject(this.cam), d = new THREE.Vector3(0, 0, -1).applyQuaternion(this.cam.quaternion), t = -v.y / d.y; return { x: v.x + d.x * t, z: v.z + d.z * t }; }
  pick(px: number, py: number, slack = 0): Ent | undefined { let best: Ent | undefined, bd = 1e9; const tall: Partial<Record<string, number>> = { tree: 1.7, hut: 1.3, raptor: 1.1, gatherer: .95, hunter: .95, child: .6, fire: .8, berry: .4, rock: .4, pen: .4 }; for (const e of this.sim.ents.values()) { const p = this.screen(e.x, tall[e.kind] ?? .3, e.z), r = (Math.max(.55, RADIUS[e.kind] * (e.kind === "tree" ? 1.5 : 1.25))) * this.zoom + slack, d = Math.hypot(p.x - px, p.y - py) / r - (isUnit(e) || e.kind === "egg" ? .6 : e.kind === "nest" ? .3 : 0); if (Math.hypot(p.x - px, p.y - py) < r && d < bd) { bd = d; best = e; } } return best; }
  setGhost(kind?: "hut" | "pen") { if (this.ghost) this.scene.remove(this.ghost.mesh); this.ghost = undefined; if (!kind) return; const m = this.make(kind).root; m.traverse(o => { if (o instanceof THREE.Mesh) { o.material = this.faded; o.castShadow = false; } }); this.scene.add(m); this.ghost = { mesh: m, ok: false, kind }; }
  box?: { x: number; y: number; X: number; Y: number }; mark?: { x: number; z: number; t: number; bad: boolean };
  private overlay(dt: number) {
    const g = this.g2; g.clearRect(0, 0, this.W, this.H); const R = Math.round;
    for (const p of [...this.puffs]) { p.life -= dt; if (p.life <= 0) { this.puffs.splice(this.puffs.indexOf(p), 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= (p.g ?? 9) * dt; const s = this.screen(p.x, Math.max(0, p.y), p.z), q = p.size ?? (p.life > .4 ? 3 : 2); g.fillStyle = p.c; if (p.heart) { for (const [a, b, c, d] of HEART) g.fillRect(R(s.x) + a, R(s.y) + b, c, d); continue; } if (p.smoke) g.globalAlpha = Math.min(1, p.life * 1.4) * p.smoke; g.fillRect(R(s.x), R(s.y), q, q); g.globalAlpha = 1; }
    this.rings = this.rings.filter(o => (o.t += dt * 1.8) < 1); for (const o of this.rings) { g.fillStyle = o.c; g.globalAlpha = 1 - o.t; const k = o.r * (this.calm ? 1 : .3 + .7 * (1 - (1 - o.t) ** 3)); for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, s = this.screen(o.x + Math.cos(a) * k, .05, o.z + Math.sin(a) * k); g.fillRect(R(s.x), R(s.y), 2, 2); } g.globalAlpha = 1; }
    this.cuts = this.cuts.filter(o => (o.t += dt * 5) < 1); for (const o of this.cuts) { const s = this.screen(o.x, 1.1, o.z), n = 12; g.fillStyle = "#fff4e0"; for (let k = -1; k <= 1; k++) for (let i = 0; i < n; i++) if (i / n < o.t * 2.2 && i / n > o.t * 2.2 - 1.2) g.fillRect(R(s.x + (i - n / 2) * o.a + k * 5), R(s.y + (i - n / 2) * 1.2), i > 2 && i < n - 3 ? 2 : 1, 2); }
    for (const e of this.sim.ents.values()) {
      const hurt = e.hp < e.max && (isUnit(e) || isBuilding(e)), sel = this.selected.has(e.id), work = isBuilding(e) && e.progress < 1, baby = e.kind === "baby" && e.team === WILD; if (!hurt && !sel && !work && !baby && !e.carry && this.hover !== e.id) continue; const l = this.looks.get(e.id), h = ({ hut: 3.6, fire: 2.5, pen: 1.8, raptor: 2.5, baby: 1.5 } as Record<string, number>)[e.kind] ?? 2.35, s = this.screen(l && isUnit(e) ? l.x : e.x, h, l && isUnit(e) ? l.z : e.z), w = isBuilding(e) ? 34 : 16, x = R(s.x - w / 2), y = R(s.y);
      if (work || hurt || sel) { g.fillStyle = "#140c0a"; g.fillRect(x - 1, y - 1, w + 2, 4); g.fillStyle = work ? "#e8c070" : e.team === PLAYER ? "#8cc152" : "#d8432c"; g.fillRect(x, y, Math.max(1, R(w * (work ? e.progress : e.hp / e.max))), 2); }
      if (baby) { const t = 1 - e.age / K.babyStays; g.fillStyle = "#140c0a"; g.fillRect(x - 1, y - 1, w + 2, 4); g.fillStyle = "#f0a0a8"; g.fillRect(x, y, R(w * t), 2); g.fillStyle = "#f0a0a8"; for (const [a, b, c, d] of HEART) g.fillRect(R(s.x) + a, y + b, c, d); }
      if (e.carry && e.amount > 1 && e.team === PLAYER) { g.fillStyle = "#140c0a"; g.fillRect(R(s.x) - 3, y - 7, 6, 5); g.fillStyle = e.carry === "food" ? "#d8483f" : e.carry === "wood" ? "#a87a48" : "#a8a498"; g.fillRect(R(s.x) - 2, y - 6, 4, 3); }
    }
    g.font = '15px "Jersey 15", monospace'; g.textAlign = "center"; this.words = this.words.filter(o => (o.t += dt * .8) < 1); for (const o of this.words) { const s = this.screen(o.x, 2.9 + (this.calm ? 0 : o.t * 1.5), o.z), x = R(s.x), y = R(s.y); g.globalAlpha = Math.min(1, (1 - o.t) * 3); g.fillStyle = "#140c0a"; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) g.fillText(o.s, x + a, y + b); g.fillStyle = o.c; g.fillText(o.s, x, y); g.globalAlpha = 1; }
    if (this.alarm < 1) { this.alarm += dt * .5; const v = Math.sin(Math.min(1, this.alarm) * Math.PI) * .5, e = 26; for (let i = 0; i < e; i += 2) { g.fillStyle = `rgba(190,36,14,${v * (1 - i / e) ** 2})`; g.fillRect(i, i, this.W - 2 * i, 2); g.fillRect(i, this.H - i - 2, this.W - 2 * i, 2); g.fillRect(i, i + 2, 2, this.H - 2 * i - 4); g.fillRect(this.W - i - 2, i + 2, 2, this.H - 2 * i - 4); } } // one slow red glow at the edges, never a flash
    if (this.mark) { this.mark.t += dt; const s = this.screen(this.mark.x, 0, this.mark.z), r = R(3 + (1 - Math.min(1, this.mark.t * 3)) * 6); g.fillStyle = this.mark.bad ? "#ff6a48" : "#ffe9a8"; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) g.fillRect(R(s.x + a * r), R(s.y + b * r * .7), 2, 2); if (this.mark.t > .5) this.mark = undefined; }
    if (this.box) { const b = this.box, x = R(Math.min(b.x, b.X)) + .5, y = R(Math.min(b.y, b.Y)) + .5; g.fillStyle = "rgba(255,225,150,.14)"; g.strokeStyle = "#ffe9a8"; g.fillRect(x, y, Math.abs(b.X - b.x), Math.abs(b.Y - b.y)); g.strokeRect(x, y, R(Math.abs(b.X - b.x)), R(Math.abs(b.Y - b.y))); }
    if (this.ghost) { const m = this.ghost.mesh.position, r = RADIUS[this.ghost.kind as "hut"] + .3; g.fillStyle = this.ghost.ok ? "#a8e070" : "#ff5a3c"; for (let i = 0; i < 28; i++) { const a = i / 28 * 6.28, s = this.screen(m.x + Math.cos(a) * r, 0, m.z + Math.sin(a) * r); g.fillRect(R(s.x), R(s.y), 2, 2); } }
  }
}
