// 大场面“跳伞抢飞艇”（402–404）：点开以后按顺序演一遍，自动镜头带着看，用户一拖动就变成自己看。
// 平时什么都不占；点开才在 Worker 里生成模型和弹道，退出就全部放掉，并回到点开以前的章节、时刻和天气。
import * as THREE from 'three';
import type { Mount, World, WorldModule } from '../../../contracts/world.ts';
import CR from '../../../data/crests.json';
import type { CityMaterial } from '../city/material.ts';
import { puffTex } from '../city/fx.ts';
import { ANCHORS } from '../city/sites/luoye/plan.ts';
import { C as MC, mx } from '../city/pal.ts';
import { HUE } from '../city/sites/xizhou/lib.ts';
import { cityMat } from '../index.ts';
import { lampPoints } from '../rift/lamps.ts';
import { assemble } from '../rift/stream.ts';
import type { Made } from '../rift/tree.ts';
import { Rig, build, type Parts } from '../ship/rig.ts';
import { Bar } from './bar.ts';
import type { Cast } from './cast.ts';
import { CHAIN, PARTS, type Part } from './craft.ts';
import { Puffs, Ropes, Shield, Shots, Troops, banner } from './fx.ts';
import { AT, BASE, CUTS, GRAZE, END, KEY, LINES, PLANES, SHOW, camera, fallen, jet, mix, onShip, plane, pod, tilt, type Pose, type V3 } from './plot.ts';
import { After } from './sky.ts';
import { smooth } from '../../shared/noise.ts';

type Rgb = [number, number, number];
const OLIVE = mx(MC.olive, MC.graphite, .35, .8), SKIN = mx(MC.ceramic, MC.concrete, .35, .9), EXO = mx(MC.graphite, MC.alloy, .35, .8), BLACK = mx(MC.graphite, MC.asphalt, .5, .6), IRON = mx(MC.graphite, MC.asphalt, .3, .5);
/** 三边各六种料子：衣服、手、枪和靴子、外骨骼、头盔、标志 */
const COLOR: Rgb[] = [OLIVE, SKIN, IRON, EXO, mx(MC.olive, MC.graphite, .5, .8), HUE.union, BLACK, SKIN, IRON, BLACK, mx(MC.graphite, MC.rust, .15, .6), mx(MC.hazard, MC.rust, .4, .7), mx(MC.olive, MC.soil, .35, .7), SKIN, IRON, mx(MC.olive, MC.alloy, .35, .7), mx(MC.olive, MC.graphite, .3, .7), HUE.union] as Rgb[];

/** 正在演的一场：所有物体和每帧的摆放 */
class Scene {
  T = 0; private root = new THREE.Group(); /** 烟、火、曳光弹 */ private veil = new THREE.Group(); private haze: Mount; private rig: Rig; private ship: THREE.Group; private part = new Map<Part, THREE.Group>(); private geo: (THREE.BufferGeometry | undefined)[] = []; private mount: Mount; private pts = lampPoints(); private tex = puffTex();
  private right: THREE.Group; private chains: { o: THREE.Object3D; a: V3; hook: V3 }[] = []; private planes: { o: THREE.Object3D; props: THREE.Object3D[] }[] = []; private jet = new THREE.Group(); private wings: THREE.Object3D[] = []; private pod = new THREE.Group();
  private puffs: Puffs; private shots: Shots; private troops: Troops; private ropes: Ropes; private shield = new Shield(GRAZE); private flag: ReturnType<typeof banner>; private after: After; private n = 0; private was = -1; private m = new THREE.Matrix4(); private x = new THREE.Vector3(); private y = new THREE.Vector3(); private z = new THREE.Vector3();
  constructor(private w: World, hull: Parts, made: Map<Part, Made>, c: Cast, mat: CityMaterial, private y0: number) {
    for (const [k, v] of made) { const a = assemble(v, mat.get(1, 'solid'), undefined, this.pts, undefined); this.geo.push(...a.list); w.prime(...a.list); this.part.set(k, a.g); } const get = (k: Part) => this.part.get(k)!.clone(), fix = <O extends THREE.Object3D>(o: O) => { o.matrixAutoUpdate = false; return o; };
    this.rig = new Rig(w, mat, this.pts); this.rig.take(3, hull); this.rig.use(3); this.ship = fix(this.rig.o); this.right = this.rig.right; this.ship.add(get('deck'));
    const HOOK: [number, number][] = [[-104, -14], [138, -14], [-104, 14], [138, 14]]; ANCHORS.forEach(([x, z], i) => { const o = fix(get('chain')), [s, t] = HOOK[i]; this.chains.push({ o, a: [x - BASE.x, w.groundAt(KEY, x, z) - y0 - 2, z - BASE.z], hook: [s, -39, t] }); this.root.add(o); });
    for (const _ of PLANES) { const o = fix(new THREE.Group()), props = [-1, 1].map(e => { const p = get('screw'); p.position.set(4.75, -.45, e * 4.2); return p; }); o.add(get('hauler'), ...props); this.planes.push({ o, props }); this.root.add(o); }
    this.jet.add(get('jet')); for (const e of [1, -1]) { const q = get('jetwing'), o = new THREE.Group(); o.add(q); o.scale.z = e; o.position.set(-3.4, 0, e * .9); this.wings.push(o); this.jet.add(o); } fix(this.pod).add(get('pod')); this.root.add(this.ship, fix(this.jet), this.pod);
    this.puffs = new Puffs(c.puffs, this.tex); this.shots = new Shots(c.shots); this.troops = new Troops(c.men, AT.blow, COLOR, [mx(MC.canvas, MC.olive, .5, .9) as Rgb, mx(MC.canvas, MC.ceramic, .5, .95) as Rgb]); this.ropes = new Ropes(c.ropes); this.flag = banner(flagTex()); const f = this.flag.o; f.position.set(92, -48.5, 18.6); f.rotation.y = Math.PI; this.ship.add(f);
    this.root.add(this.troops.o); this.veil.add(this.shield.o, this.ropes.o, this.puffs.o, this.shots.o); this.after = new After(w); this.mount = w.mount(this.root, KEY, BASE.x, y0, BASE.z, { radius: 3e4, castShadow: false, minPx: 0 }); this.haze = w.mount(this.veil, KEY, BASE.x, y0, BASE.z, { radius: 3e4, castShadow: false, minPx: 0, late: true }); this.show(0);
  }
  /** 场地坐标换成局部坐标，镜头用 */ local = (p: V3): V3 => [BASE.x + p[0], this.y0 + p[1], BASE.z + p[2]];
  private basis(p: V3, f: V3, roll: number, nose = 0) { const F = this.x.set(...f).normalize(), Z = this.z.set(-F.z, 0, F.x).normalize(), Y = this.y.crossVectors(Z, F); if (nose) { const c = Math.cos(nose), s = Math.sin(nose), a = F.clone(); F.multiplyScalar(c).addScaledVector(Y, s); Y.multiplyScalar(c).addScaledVector(a, -s); } if (roll) { const c = Math.cos(roll), s = Math.sin(roll), a = Y.clone(); Y.multiplyScalar(c).addScaledVector(Z, s); Z.multiplyScalar(c).addScaledVector(a, -s); } return this.m.makeBasis(F, Y, Z).setPosition(p[0], p[1], p[2]); }
  private put(o: THREE.Object3D, q: Pose | undefined, nose = 0) { o.visible = !!q; if (q) { o.matrix.copy(this.basis(q.p, q.f, q.roll, nose)); o.matrixWorldNeedsUpdate = true; } }
  /** 把所有东西摆到第 T 秒的样子 */
  show(T: number) {
    this.T = T; const O = onShip(0, 0, 0, T), X = onShip(1, 0, 0, T), Y = onShip(0, 1, 0, T), Z = onShip(0, 0, 1, T), d = (a: V3, v: THREE.Vector3) => v.set(a[0] - O[0], a[1] - O[1], a[2] - O[2]); this.ship.matrix.makeBasis(d(X, this.x), d(Y, this.y), d(Z, this.z)).setPosition(...O); this.ship.matrixWorldNeedsUpdate = true; const ship = this.ship.matrix.clone();
    const broken = T >= AT.hit + .12; this.rig.state(broken, T >= AT.bay + .1, false); this.rig.spin(T * 9, T * .9);
    const f = fallen(T), P = [44, 12, 64]; if (f) { this.right.matrix.makeRotationFromEuler(new THREE.Euler(f.r[0], f.r[1], f.r[2])).setPosition(0, 0, 0); this.right.matrix.multiply(this.m.makeTranslation(-P[0], -P[1], -P[2])).premultiply(this.m.makeTranslation(P[0] + f.d[0], P[1] + f.d[1], P[2] + f.d[2])); } else this.right.matrix.identity(); this.right.matrixWorldNeedsUpdate = true; this.right.visible = !f || onShip(0, f.d[1], 0, T)[1] > 8;
    const k = tilt(T); this.rig.engine((g, i) => { const dead = g > 0 ? T > AT.hit : T > AT.hit + 5, v = dead ? g > 0 ? AT.hit : AT.hit + 5 : T; return [(g > 0 && broken ? tilt(AT.hit) : k) * (1 - .04 * i), g * (v * 11 + Math.max(0, Math.min(v, AT.hit + 3) - AT.tilt) * 15 + i * 1.3)]; });
    for (const c of this.chains) { const b = onShip(...c.hook, T), v: V3 = [b[0] - c.a[0], b[1] - c.a[1], b[2] - c.a[2]], L = Math.hypot(...v); c.o.matrix.copy(this.basis(c.a, v, 0)).scale(this.x.set(L / CHAIN, 1, 1)); c.o.matrixWorldNeedsUpdate = true; }
    this.planes.forEach((q, i) => { this.put(q.o, plane(i, T)); if (q.o.visible) q.props.forEach((p, k) => { p.rotation.x = T * 26 + k * 1.1 + i; }); });
    const j = jet(T); this.put(this.jet, j, j?.nose); if (j) this.wings.forEach((o, k) => { const e = k ? -1 : 1, u = Math.max(0, j.torn - (k ? .16 : 0)); o.position.set(-3.4 - u * 46 - u * u * 30, u * 9, e * (.9 + u * 7)); o.rotation.set(e * u * 9, u * 5, u * 7); }); this.put(this.pod, pod(T));
    const fl = this.flag.o, u = smooth(AT.flag + 2.2, AT.flag + 3.4, T); fl.visible = u > 0; fl.scale.set(.15 + .85 * u, .5 + .5 * u, 1); this.flag.set(T); this.troops.update(T, ship); const c = this.w.camera, px = 2 * Math.tan(c.fovY / 2) / c.viewH; this.shots.update(T, px); this.ropes.update(T, px, ship); this.shield.update(T, ship);
    const e = this.w.site(KEY).toLocal(c.pos), cut = Math.abs(T - this.was) > .3; this.puffs.update(T, [e[0] - BASE.x, e[1] - this.y0, e[2] - BASE.z], this.n++ % 3 === 0 || cut); this.was = T; this.after.update(smooth(AT.clear + 4, AT.clear + 9, T), T, this.w.site(KEY).toWorld(...this.local(O)));
  }
  get live() { return this.puffs.live; }
  dispose() { this.mount.dispose(); this.haze.dispose(); this.rig.dispose(); for (const g of this.geo) g?.dispose(); for (const q of [this.puffs, this.shots, this.troops, this.ropes, this.shield, this.flag, this.after]) q.dispose(); this.pts.dispose(); this.tex.dispose(); }
}
/** 联盟旗：徽章在中间。底色和比例是推测，原文只说近五米长 */
function flagTex(): THREE.CanvasTexture { const c = document.createElement('canvas'); c.width = 1024; c.height = 648; const g = c.getContext('2d')!, css = (v: readonly number[]) => `rgb(${v.slice(0, 3).map(x => Math.round(255 * Math.min(1, Math.max(0, x)) ** (1 / 2.2))).join()})`; g.fillStyle = css(HUE.union); g.fillRect(0, 0, 1024, 648); g.fillStyle = css(HUE.white); g.translate(512 - 252, 324 - 252); g.scale(21, 21); g.fill(new Path2D((CR as Record<string, string[]>).union[0]), 'evenodd'); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

let w: World, sc: Scene | undefined, bar: Bar | undefined, playing = false, free = false, opening = 0, back: { ch: number; hour?: number; weather: World['settings']['weather'] } | undefined, sky = '';
const rest = (ms: number) => new Promise(r => setTimeout(r, ms));
/** 天气跟着剧情走：下雨，夺下飞艇以后放晴 */
const weather = (T: number) => { const k = T >= AT.clear ? 'cloudy' : 'rain'; if (k !== sky) { sky = k; w.set({ weather: k }); } };
/** 走时间。自动镜头时由镜头来走，镜头和飞机才是同一刻的位置，不会抖 */
let ticked = false; const go = (dt: number) => { if (!sc || !playing) return; sc.T = Math.min(END, sc.T + dt); if (sc.T >= END) playing = false; };
function auto() { w.film(dt => { go(dt); ticked = true; const c = camera(sc?.T ?? 0), L = sc!.local; return { siteKey: KEY, eye: L(c.eye), at: L(c.at), fov: c.fov }; }, () => { free = true; }); /* 换镜头时旧镜头会报一次“被接管”，所以放在后面 */ free = false; }
function seek(T: number) { if (!sc) return; sc.T = T; weather(T); if (T < END && !playing) playing = true; if (!free) auto(); }
function quit() {
  opening++; if (!bar) return; bar.dispose(); bar = undefined; sc?.dispose(); sc = undefined; playing = false; w.film(undefined); document.getElementById('ui')?.classList.remove('bare', 'nolabel'); if (back) { w.setChapter(back.ch); w.set({ hour: back.hour, weather: back.weather }); back = undefined; } void w.flyTo({ siteKey: KEY, x: BASE.x, z: BASE.z, y: 420, distance: 1100, tilt: 74, heading: 300, seconds: 1.6 });
}
async function open() {
  if (bar) return; const me = ++opening, mat = cityMat(); if (!mat) return; const ui = document.getElementById('ui')!; back = { ch: w.chapter, hour: w.settings.hour, weather: w.settings.weather }; ui.classList.add('bare', 'nolabel'); playing = false; free = false; sky = '';
  bar = new Bar(ui, '跳伞抢飞艇', END, LINES, { toggle() { if (!sc) return; if (sc.T >= END) { sc.T = 0; auto(); } playing = !playing || sc.T === 0; weather(sc.T); }, seek, auto, quit }); bar.text(0, '正在准备这场仗……');
  w.setChapter(SHOW); w.set({ hour: 8 }); weather(0); const c0 = camera(0), y0 = w.groundAt(KEY, BASE.x, BASE.z); w.film(() => ({ siteKey: KEY, eye: [BASE.x + c0.eye[0], y0 + c0.eye[1], BASE.z + c0.eye[2]], at: [BASE.x + c0.at[0], y0 + c0.at[1], BASE.z + c0.at[2]], fov: c0.fov }));
  const t = performance.now(), run = <O,>(n: string, a: unknown) => w.jobs.run<O>(n, a, { priority: 60 });
  try { const [cast, hull, ...parts] = await Promise.all([run<Cast>('scenes:battlecast', 0), build(w, 3, undefined, 60), ...PARTS.map(k => run<Made>('scenes:battle', k))]) as [Cast, Parts, ...Made[]]; await w.groundReady(KEY, BASE.x, BASE.z); await rest(900); /* 从太空直接点进来时，城市的着色器和贴图才刚开始准备；不等它们，前十几秒看不到飞艇 */ for (let ms = 0; me === opening && (ms < 60000 && !(mat.ready && mat.loaded) || ms < 14000 && (w.stats().pending ?? 0) > 3); ms = performance.now() - t) { if (ms > 7000) bar?.text(0, '正在准备这场仗……第一次打开要多等一会儿'); await rest(150); } if (me !== opening) return; sc = new Scene(w, hull, new Map(PARTS.map((k, i) => [k, parts[i]])), cast, mat, w.groundAt(KEY, BASE.x, BASE.z)); await rest(700); if (me !== opening) return; playing = true; auto(); }
  catch (e) { console.error('大场面', e); if (me === opening) quit(); }
}
const mod: WorldModule = {
  id: 'battle', init(W) { w = W; w.on('open', e => { if (e.panel === 'battle') void open(); }); (globalThis as { dbg?: Record<string, unknown> }).dbg && ((globalThis as { dbg?: Record<string, unknown> }).dbg!.battle = { open, quit, seek, hold(T: number) { seek(T); playing = false; sc?.show(T); }, get scene() { return sc; }, get ready() { return !!sc; } }); },
  update(_w, dt) { if (!bar) return; if (sc) { if (!ticked) go(dt); ticked = false; weather(sc.T); sc.show(sc.T); let l = LINES[0]; for (const q of LINES) if (sc.T >= q[0]) l = q; bar.text(l[1], l[2]); } bar.update(sc?.T ?? 0, playing || !sc, free); },
  trim(l) { if (l) quit(); }, stats(): Record<string, number> { return sc ? { 战场烟火: sc.live } : {}; }, dispose() { quit(); },
};
export default mod; void CUTS; void mix;
