// 引擎 v0：能跑通的最小实现，让场景和资料模块从第一天起就在真实地球上开发。
// 正式的大气、海洋、云、植被、阴影、后处理和性能调度由引擎组在此基础上替换，接口见 contracts/world.ts。
import * as THREE from 'three';
import type { CameraState, Cut, Events, Mount, MountOptions, Quality, TexSet, World, WorldModule } from '../../contracts/world.ts';
import { anchorAt, D2R, R, dirToLL, llToDir, site, type V3 } from '../shared/geo.ts';
import { dot, norm } from '../shared/vec.ts';
import { Controls, Rig, type View } from './camera.ts';
import { Terrain, type GroundX, type HeightGrid } from '../shared/terrain.ts';
import { patches } from '../scenes/ground.ts';
import { assets } from './assets.ts';
import { JobPool } from './jobs.ts';
import './lighting.ts';
import { Ground } from './ground.ts';
import { U } from './shared.ts';

export async function createWorld(canvas: HTMLCanvasElement, modules: WorldModule[]): Promise<World> {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true, stencil: false });
  renderer.info.autoReset = false; renderer.shadowMap.enabled = false;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, .15, 1e13); cam.matrixAutoUpdate = false;
  const sun = norm(llToDir(58, 12)); // v0 固定太阳，正午偏西，照亮主舞台
  const light = new THREE.DirectionalLight(0xfff2dd, 3.2); light.position.set(...sun).multiplyScalar(1000); scene.add(light, light.target);
  const hemi = new THREE.HemisphereLight(0xa9c6e8, 0x6b6252, .9); scene.add(hemi);
  // 先画到 HDR 目标再做色调映射。反向深度必须配 32 位浮点深度缓冲，默认画布只有 24 位定点，远近同框会闪。
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.FloatType) });
  const post = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: rt.texture } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;uniform sampler2D t;void main(){vec3 c=texture2D(t,v).rgb;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);gl_FragColor=sRGBTransferOETF(vec4(clamp(c,0.,1.),1.));}' }));
  const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); post.frustumCulled = false; postScene.add(post);

  // ── 地形数据：只有主线程存高程，Worker 按需拿裁剪好的小块
  const pool = new JobPool(Math.max(2, Math.min(6, (navigator.hardwareConcurrency || 8) - 3)));
  const dec = async (n: string) => { const b = await assets.bytes(n); return pool.run<HeightGrid[]>('earth:decode', b, { transfer: [b] }); };
  const [lo, hi] = await Promise.all([dec('assets/earth/height_lo.bin'), dec('assets/earth/height_hi.bin')]);
  const terrain = new Terrain(lo[0], hi[0], patches), ground = new Ground(renderer, pool, terrain, lo, hi); scene.add(ground.group);
  await ground.load(assets);

  let chapter = 700, quality: Quality = 'high', time = 0, frame = 0;
  const listeners = new Map<string, Set<(v: any) => void>>();
  const emit = (k: string, v: unknown) => listeners.get(k)?.forEach(f => { try { f(v); } catch (e) { console.error(e); } });

  // ── 镜头
  const camera: CameraState = { pos: [0, 0, 0], forward: [0, 0, -1], up: [0, 1, 0], fovY: 50 * D2R, viewW: 1, viewH: 1, alt: 0, agl: 0, moving: false };
  const tmpG: GroundX = { h: 0, water: 0, veg: 1, surf: 0, surfW: 0 }, surfaceDir = (d: ArrayLike<number>) => { const g = terrain.sample(d, chapter, terrain.near(d, 0), tmpG, 4); return Math.max(g.h, g.water > -1e8 ? g.water : 0); };
  const rig = new Rig({ ground: surfaceDir }), ctl = new Controls(rig, canvas), home = anchorAt('qingquan', 1e9) ?? { site: site('qingquan:'), x: 0, z: 0 };
  rig.set({ dir: home.site.dir(home.x, home.z), h: 0, dist: 1.6e7, heading: 0, tilt: 0 });
  const placeCamera = () => {
    rig.write(camera); const F = camera.forward, U = camera.up, X = rig.right; cam.matrix.set(X[0], U[0], -F[0], 0, X[1], U[1], -F[1], 0, X[2], U[2], -F[2], 0, 0, 0, 0, 1); cam.matrixWorld.copy(cam.matrix); cam.matrixWorldInverse.copy(cam.matrix).invert();
  };

  // ── 挂载物
  interface M { o: THREE.Object3D; w: V3; r: number; minPx: number; vis: boolean; rot: number[] } const mounts = new Set<M>(), root = new THREE.Group(); scene.add(root);
  const updateMounts = () => { const p = camera.pos, F = camera.forward, k = camera.viewH / 2 / Math.tan(camera.fovY / 2); for (const m of mounts) { const x = m.w[0] - p[0], y = m.w[1] - p[1], z = m.w[2] - p[2], d = Math.hypot(x, y, z); const v = m.vis && x * F[0] + y * F[1] + z * F[2] > -m.r && (d < m.r || m.r * 2 * k / d > m.minPx) && (d < 5e4 || dot(m.w, p) > (R * R) * .98); m.o.visible = v; if (v) { const b = m.rot; m.o.matrix.set(b[0], b[3], b[6], x, b[1], b[4], b[7], y, b[2], b[5], b[8], z, 0, 0, 0, 1); m.o.matrixWorldNeedsUpdate = true; } } };
  const texCache = new Map<string, TexSet>(); const texInfo = (await assets.json<Record<string, { metres: number }>>('assets/tex/tex.json')) ?? {};
  const ray = new THREE.Raycaster();

  const world: World = {
    camera, scene, renderer, assets, jobs: pool, sun, get chapter() { return chapter; }, get time() { return time; }, get quality() { return quality; }, site,
    groundAt: (key, x, z) => terrain.heightAt(site(key), x, z, chapter),
    groundGrid: (key, x0, z0, dx, dz, nx, nz) => ground.grid({ key, x0, z0, dx, dz, nx, nz, chapter, detail: 4 }),
    mount(o, key, x, y, z, opt: MountOptions) { const f = site(key), m: M = { o, w: f.toWorld(x, y, z), r: opt.radius, minPx: opt.minPx ?? 1.5, vis: true, rot: f.basis(x, z) }; o.matrixAutoUpdate = false; root.add(o); mounts.add(m);
      const h: Mount = { object: o, get visible() { return m.vis; }, set visible(v) { m.vis = v; }, move(a, b, c) { m.w = f.toWorld(a, b, c); m.rot = f.basis(a, c); }, dispose() { root.remove(o); mounts.delete(m); } }; o.userData.mount = { siteKey: key }; return h; },
    tex(name) { let t = texCache.get(name); if (t) return t; const L = (s: string, srgb: boolean) => { const x = new THREE.Texture(); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 8; if (srgb) x.colorSpace = THREE.SRGBColorSpace; assets.image(`assets/tex/${name}_${s}.webp`).then(b => pool.upload(() => { x.image = b; x.needsUpdate = true; }), e => console.error(e)); return x; };
      t = { map: L('c', true), normalMap: L('n', false), ormMap: L('o', false), metres: texInfo[name]?.metres ?? 2 }; texCache.set(name, t); return t; },
    setCut(c: Cut | undefined) { emit('cut', c); },
    setChapter(ch) { if (ch === chapter) return; const a = chapter; chapter = ch; ground.setChapter(a, ch); for (const m of modules) m.setChapter?.(ch); emit('chapter', ch); },
    flyTo(t) { const dir = norm('siteKey' in t ? site(t.siteKey).dir(t.x, t.z) : llToDir(t.lon, t.lat)), h = surfaceDir(dir) + ('siteKey' in t ? t.y ?? 0 : 0); return ctl.fly({ dir, h, dist: t.distance ?? 900, heading: (t.heading ?? 0) * D2R, tilt: (t.tilt ?? 45) * D2R }); },
    project(w) { const v = new THREE.Vector4(w[0] - camera.pos[0], w[1] - camera.pos[1], w[2] - camera.pos[2], 1), d = Math.hypot(v.x, v.y, v.z); v.applyMatrix4(cam.matrixWorldInverse); const depth = -v.z; v.applyMatrix4(cam.projectionMatrix); const x = (v.x / v.w + 1) / 2 * camera.viewW, y = (1 - v.y / v.w) / 2 * camera.viewH; const o = camera.pos, r = norm([w[0] - o[0], w[1] - o[1], w[2] - o[2]]), b = dot(o, r), q = b * b - (dot(o, o) - (R - 200) ** 2), hid = q > 0 && -b - Math.sqrt(q) > 0 && -b - Math.sqrt(q) < d - 300; return { x, y, depth, visible: depth > 0 && !hid && x > -50 && y > -50 && x < camera.viewW + 50 && y < camera.viewH + 50 }; },
    pick(px, py) { const r = rig.ray(px, py); ray.ray.origin.set(0, 0, 0); ray.ray.direction.set(...r); ray.near = 0; ray.far = 1e9; const h = ray.intersectObjects(root.children.filter(o => o.visible), true)[0]; let o: THREE.Object3D | null | undefined = h?.object; while (o && !o.userData.id && o.parent && o.parent !== root) o = o.parent; const w: V3 | undefined = h ? [camera.pos[0] + h.point.x, camera.pos[1] + h.point.y, camera.pos[2] + h.point.z] : rig.cast(r); return w && { world: w, object: h?.object, id: o?.userData.id }; },
    on(k, fn) { let s = listeners.get(k); if (!s) listeners.set(k, s = new Set()); s.add(fn as any); return () => s!.delete(fn as any); }, emit: emit as any,
  };

  const resize = () => { const w = canvas.clientWidth || innerWidth || 1280, h = canvas.clientHeight || innerHeight || 720, d = Math.min(1.5, devicePixelRatio || 1); if (camera.viewW === w && camera.viewH === h) return; camera.viewW = w; camera.viewH = h; renderer.setPixelRatio(d); renderer.setSize(w, h, false); rt.setSize(Math.round(w * d), Math.round(h * d)); rig.w = w; rig.h = h; cam.aspect = w / h; cam.near = .15; cam.far = 1e13; cam.updateProjectionMatrix(); };
  const pv = new THREE.Matrix4(); let last = performance.now(); const times: number[] = [];
  const tick = (now: number) => {
    const dt = Math.min(.1, (now - last) / 1000); times.push(now - last); if (times.length > 600) times.shift(); last = now; time += dt; frame++; resize(); camera.moving = ctl.step(dt, now); placeCamera(); U.uCam.value.set(...camera.pos); U.uSun.value.set(...sun); U.uTime.value = time % 3600; U.uPix.value = 2 * Math.tan(camera.fovY / 2) / (camera.viewH * renderer.getPixelRatio()); pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); ground.update(camera, pv, chapter, time);
    for (const m of modules) try { m.update?.(world, dt); } catch (e) { console.error(m.id, e); } pool.flush(camera.moving ? 3 : 6); updateMounts(); renderer.info.reset();
    renderer.setRenderTarget(rt); renderer.setClearColor(0x05070a, 1); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.render(postScene, postCam);
  };
  renderer.setAnimationLoop(tick);
  (window as any).dbg = { rig, ctl, terrain, pool, ground, mounts, renderer, U, tick: () => tick(performance.now()), ll: () => dirToLL(rig.view().dir), stats: () => { const s = [...times].sort((a, b) => a - b); return { p50: s[s.length >> 1], p95: s[s.length * .95 | 0], p99: s[s.length * .99 | 0], max: s.at(-1), calls: renderer.info.render.calls, tris: renderer.info.render.triangles, ...ground.stat, pending: pool.pending }; }, set: (o: Partial<View>) => { ctl.stop(); rig.set({ ...rig.view(), ...o }); rig.collide(); placeCamera(); },
    shot: async (name: string) => { tick(performance.now()); const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d')!.drawImage(canvas, 0, 0); await fetch('/shot?name=' + name, { method: 'POST', body: c.toDataURL('image/jpeg', .88) }); return [c.width, c.height]; } };
  return world;
}
