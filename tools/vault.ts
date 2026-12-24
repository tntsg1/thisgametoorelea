// 避难所预览页：不载入地球，只用真正的避难所模块、成像和大气，软件渲染也能很快出图。由 tools/vault.mjs 打包运行。
import * as THREE from 'three';
import type { Cut, World } from '../contracts/world.ts';
import { AU, Atmosphere } from '../src/engine/atmosphere.ts';
import { sky } from '../src/engine/ephem.ts';
import { EU } from '../src/engine/lighting.ts';
import { meter } from '../src/engine/meter.ts';
import { Post } from '../src/engine/post.ts';
import { U } from '../src/engine/shared.ts';
import { Shadows } from '../src/engine/shadows.ts';
import { R, dirToLL, site, type V3 } from '../src/shared/geo.ts';
import { cross, dot, norm } from '../src/shared/vec.ts';
import { BUILD, tasks } from '../src/vaults/tasks.ts';
import { LAB, lab } from './vault_lab.ts';
import * as mod from '../src/vaults/view.ts';

BUILD.lab = lab; mod.SPECS.push(LAB);
const D = Math.PI / 180, /** 下载也算忙，不然只拍一层时几何先算完，贴图和字牌还没到就截图了 */ bytes = async (n: string) => { busy++; try { return await (await fetch('/' + n)).arrayBuffer(); } finally { busy--; } };
interface View { mode?: 'off' | 'all' | number; vault?: string; ch?: number; hour?: number; /** 目标点（相对避难所中心和入口地面） */ at?: V3; dist?: number; tilt?: number; heading?: number; /** 走进去看：眼睛位置和看向的点 */ eye?: V3; look?: V3; fov?: number; frames?: number; /** 只生成这几层，出图更快 */ levels?: number[]; quality?: string }
let renderer: THREE.WebGLRenderer, atm: Atmosphere, post: Post; const cam = new THREE.PerspectiveCamera(50, 1, .15, 1e13), scene = new THREE.Scene(), ups: { fn: () => void; pri: number }[] = [], mounts = new Set<any>(); let busy = 0, chapter = 630, night = 0, cut: Cut | undefined, room = { lit: 0, enclosed: false, pale: 0 };
const camera = { pos: [0, 0, R] as V3, forward: [0, 0, -1] as V3, up: [0, 1, 0] as V3, fovY: 50 * D, viewW: 1, viewH: 1, alt: 0, agl: 0, moving: false }, sun: V3 = [0, 0, 1], shelters: Record<string, any> = {}; let ground: THREE.Mesh, cost: Record<string, number> = {};
const primer = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()), primeScene = new THREE.Scene(); primer.frustumCulled = false; primeScene.add(primer);
const world = {
  camera, scene, sun, get night() { return night; }, hour: 12, quality: 'high', get chapter() { return chapter; }, settings: {}, get renderer() { return renderer; }, site, groundAt: () => 0, groundGrid: async (_k: string, _x: number, _z: number, _a: number, _b: number, nx: number, nz: number) => new Float32Array(nx * nz),
  jobs: { run: (task: string, payload: unknown) => { busy++; return new Promise((ok, no) => setTimeout(async () => { const t = performance.now(); try { ok((await tasks[task](payload))[0]); } catch (e) { no(e); } finally { const k = task + JSON.stringify(payload ?? '').slice(0, 40); cost[k] = Math.round(performance.now() - t); busy--; } }, 0)); }, upload: (fn: () => void, pri = 0) => { ups.push({ fn, pri }); }, get pending() { return busy + ups.length; } },
  assets: { bytes, json: async (n: string) => (await fetch('/' + n)).json(), image: async (n: string) => createImageBitmap(new Blob([await bytes(n)]), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), has: () => true },
  tex(name: string) { const L = (s: string, srgb: boolean) => { const x = new THREE.Texture(); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 4; if (srgb) x.colorSpace = THREE.SRGBColorSpace; busy++; world.assets.image(`assets/tex/${name}_${s}.webp`).then(b => { x.image = b; x.needsUpdate = true; busy--; }); return x; }; return { map: L('c', true), normalMap: L('n', false), ormMap: L('o', false), metres: 2 }; },
  prime(g: THREE.BufferGeometry) { const { start, count } = g.drawRange; g.setDrawRange(0, 0); primer.geometry = g; const rt = renderer.getRenderTarget(); renderer.setRenderTarget(null); renderer.render(primeScene, cam); renderer.setRenderTarget(rt); g.setDrawRange(start, count); }, warm: async () => {}, async send(list: any[]) { busy++; await new Promise(r => setTimeout(r, 0)); for (const q of list) if (q?.isTexture) renderer.initTexture(q); else if (q) world.prime(q); busy--; return true; }, baked: async () => undefined, setInterior(lit: number, enclosed = false, pale = 0) { room = { lit: Math.min(1, Math.max(0, lit)), enclosed, pale }; }, emit() {}, on: () => () => {}, setStage() {},
  setCut(c?: Cut) { cut = c; EU.uCutOn.value = c ? 1 : 0; if (c) { const [x0, y0, z0, x1, y1, z1] = c.box, f = site(c.siteKey), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, w = f.toWorld(cx, cy, cz), b = f.basis(cx, cz), h = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2]; EU.uCutS.value.set(h[0], h[1], h[2], Math.min(h[1], 0 - cy) / h[1]); cutAt = { w, b, h }; } },
  mount(o: THREE.Object3D, key: string, x: number, y: number, z: number, opt: { cut?: boolean; castShadow?: boolean }) { const f = site(key), m = { o, w: f.toWorld(x, y, z), rot: f.basis(x, z), vis: true }; o.matrixAutoUpdate = false; if (opt.cut === false) o.userData.noCut = true; scene.add(o); mounts.add(m); return { object: o, get visible() { return m.vis; }, set visible(v: boolean) { m.vis = v; }, move(a: number, b: number, c: number) { m.w = f.toWorld(a, b, c); m.rot = f.basis(a, c); }, dispose() { scene.remove(o); mounts.delete(m); } }; },
  project(w: V3) { const v = new THREE.Vector4(w[0] - camera.pos[0], w[1] - camera.pos[1], w[2] - camera.pos[2], 1).applyMatrix4(cam.matrixWorldInverse), depth = -v.z; v.applyMatrix4(cam.projectionMatrix); return { x: (v.x / v.w + 1) / 2 * camera.viewW, y: (1 - v.y / v.w) / 2 * camera.viewH, depth, visible: depth > 0 }; },
} as unknown as World & { assets: any }; let cutAt: { w: V3; b: number[]; h: number[] } | undefined;
const cutMat = () => { if (!cutAt) return; const { w, b, h } = cutAt, p = camera.pos, t = [w[0] - p[0], w[1] - p[1], w[2] - p[2]], r = [0, 1, 2].map(i => [b[i * 3] / h[i], b[i * 3 + 1] / h[i], b[i * 3 + 2] / h[i]]), d = r.map(k => -(k[0] * t[0] + k[1] * t[1] + k[2] * t[2])); EU.uCutM.value.set(r[0][0], r[0][1], r[0][2], d[0], r[1][0], r[1][1], r[1][2], d[1], r[2][0], r[2][1], r[2][2], d[2], 0, 0, 0, 1); };
function init(W: number, H: number) {
  const canvas = document.createElement('canvas'); canvas.style.cssText = `width:${W}px;height:${H}px;display:block`; document.body.append(canvas); const ctx = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true }) as WebGL2RenderingContext; renderer = new THREE.WebGLRenderer({ canvas, context: ctx, antialias: false, reversedDepthBuffer: true, stencil: false, depth: false }); renderer.setSize(W, H, false); renderer.info.autoReset = false; atm = new Atmosphere(renderer); post = new Post(renderer); post.aoOn = true; new Shadows(renderer, 64); cam.matrixAutoUpdate = false; scene.matrixWorldAutoUpdate = false; camera.viewW = W; camera.viewH = H; cam.aspect = W / H;
  // 地面：一大片草土色，剖面盒里的部分挖掉
  const m = new THREE.MeshStandardMaterial({ color: 0x4d5138, roughness: 1 }); m.userData.cutOn = true; ground = new THREE.Mesh(new THREE.PlaneGeometry(6e3, 6e3, 60, 60).rotateX(-Math.PI / 2), m); const g = new THREE.Group(); g.add(ground); world.mount(g, 'qingquan:', 0, 0, 0, { radius: 1e4 });
}
const shelter = (id: string) => shelters[id] ??= (mod as any).open ? (mod as any).open(world, id) : new (mod as any).Shelter(world);
const pv = new THREE.Matrix4(), ipv = new THREE.Matrix4();
/** 摆好镜头，返回所需的帧都画完后的数字 */
async function shot(v: View) {
  const t0 = performance.now(), s = shelter(v.vault ?? '404'); chapter = v.ch ?? 630; s.locate(); { const f = s.site, m = [...mounts].find(q => q.o === ground.parent)!; m.w = f.toWorld(s.cx, s.base, s.cz); m.rot = f.basis(s.cx, s.cz); } // 地面跟着避难所走
  if (v.levels) s.only = v.levels; (world as any).quality = v.quality ?? 'high'; for (const k in shelters) if (shelters[k] !== s) { shelters[k].set('off'); }
  if (v.mode !== undefined) s.set(v.mode); else if (v.eye) { s.load(); s.set('off'); }
  const f = s.site, hour = v.hour ?? 12, fov = v.fov ?? 50; let eye: V3, tgt: V3; const fr = v.mode !== undefined && !v.at && !v.eye ? s.frame() : undefined;
  if (v.eye) { eye = [s.cx + v.eye[0], s.base + v.eye[1], s.cz + v.eye[2]]; tgt = [s.cx + v.look![0], s.base + v.look![1], s.cz + v.look![2]]; }
  else { const a: V3 = v.at ? [s.cx + v.at[0], s.base + v.at[1], s.cz + v.at[2]] : fr ? [fr.x, fr.y, fr.z] : [s.cx, s.base, s.cz], d = v.dist ?? fr?.distance ?? 200, t = (v.tilt ?? fr?.tilt ?? 45) * D, h = (v.heading ?? (fr ? fr.heading - (s.spec.turn ?? 0) * 180 / Math.PI : 0)) * D; /* frame() 给的朝向按正北算，这里的坐标已经跟着楼转过 */ tgt = a; eye = [a[0] - Math.sin(h) * Math.sin(t) * d, a[1] + Math.cos(t) * d, a[2] + Math.cos(h) * Math.sin(t) * d]; }
  const E = f.toWorld(...eye), T = f.toWorld(...tgt), up = norm(E), F = norm([T[0] - E[0], T[1] - E[1], T[2] - E[2]]); let X = norm(cross(F, up)); if (!Number.isFinite(X[0]) || Math.hypot(...cross(F, up)) < 1e-4) X = f.basis(s.cx, s.cz).slice(0, 3) as V3; const Y = cross(X, F);
  camera.pos = E; camera.forward = F; camera.up = Y; camera.fovY = fov * D; camera.alt = camera.agl = Math.max(1, eye[1]); cam.fov = fov; cam.matrix.set(X[0], Y[0], -F[0], 0, X[1], Y[1], -F[1], 0, X[2], Y[2], -F[2], 0, 0, 0, 0, 1); cam.matrixWorld.copy(cam.matrix); cam.matrixWorldInverse.copy(cam.matrix).invert(); cam.updateProjectionMatrix();
  const e = sky(new Date(Date.UTC(2026, 11, 20)), hour, dirToLL(f.dir(s.cx, s.cz)).lon); for (let i = 0; i < 3; i++) sun[i] = e.sun[i]; U.uSun.value.set(...sun); AU.uMoon.value.set(...e.moon); U.uCam.value.set(...E); U.uPix.value = 2 * Math.tan(fov * D / 2) / camera.viewH; const mu = dot(up, sun), k = mu > .12 ? 0 : .011 * (e.phase ** 1.5 + .02); AU.uMoonE.value.set(k * .8, k * .9, k); night = Math.min(1, Math.max(0, (.05 - mu) / .14)); night *= night * (3 - 2 * night);
  const step = (dt: number, draw: boolean) => {
    s.update(dt); ups.sort((a, b) => b.pri - a.pri); while (ups.length) ups.shift()!.fn(); cutMat(); if (!draw) return; const mt = meter(mu, AU.uSpace.value, room.lit, room.enclosed, room.pale); post.cap.value = mt.cap; post.ref.set(mt.ref, mt.weight);
    for (const m of mounts) { const p = camera.pos, b = m.rot; m.o.matrix.set(b[0], b[3], b[6], m.w[0] - p[0], b[1], b[4], b[7], m.w[1] - p[1], b[2], b[5], b[8], m.w[2] - p[2], 0, 0, 0, 1); m.o.visible = m.vis; m.o.matrixWorldNeedsUpdate = true; m.o.updateMatrixWorld(); m.o.traverse((o: any) => { if (o.material && m.o.userData.noCut) for (const q of [o.material].flat()) if (!q.userData.noCut) { q.userData.noCut = true; q.needsUpdate = true; } }); }
    U.uTime.value += dt; post.scale = 1; post.size(camera.viewW, camera.viewH); post.begin(cam, camera.pos); pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); ipv.copy(pv).invert(); renderer.info.reset(); atm.update(camera.pos, ipv); renderer.setRenderTarget(post.rt); const q = night, c = [.32 * (1 - q) + .0006, .44 * (1 - q) + .0008, .62 * (1 - q) + .0016]; renderer.setClearColor(new THREE.Color().setRGB(c[0], c[1], c[2], THREE.LinearSRGBColorSpace), 1); renderer.autoClear = true; renderer.info.reset(); renderer.render(scene, cam); calls = renderer.info.render.calls; tris = renderer.info.render.triangles; post.end(cam, camera.pos, pv, dt, false);
  }; let calls = 0, tris = 0;
  step(.1, false); for (let i = 0; i < 4000 && (busy || ups.length); i++) { await new Promise(r => setTimeout(r, 20)); step(.1, false); } for (let i = 0; i < 60; i++) step(.1, false); await new Promise(r => setTimeout(r, 30)); while (busy) await new Promise(r => setTimeout(r, 20));
  for (let i = 0; i < 400 && s.pit && !s.pit.ready; i++) { await new Promise(r => setTimeout(r, 20)); step(.1, false); } while (busy) await new Promise(r => setTimeout(r, 20)); for (let i = 0; i < 40; i++) step(.1, false); post.cut(); const n = v.frames ?? 8, t1 = performance.now(); for (let i = 0; i < n; i++) step(i < 3 ? 1 : .016, true); renderer.getContext().finish(); const err = renderer.getContext().getError(); await post.meter();
  return { calls, tris, ms: Math.round(performance.now() - t0), frame: Math.round((performance.now() - t1) / n), exp: +post.exposure.toFixed(2), err, info: { ...s.info, 盒: s.box.map(Math.round), 眼: s.eye.toArray().map(Math.round) }, cost, geo: renderer.info.memory };
}
Object.assign(window, { init, shot, world, cost });
