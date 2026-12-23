// 引擎 v0：能跑通的最小实现，让场景和资料模块从第一天起就在真实地球上开发。
// 正式的大气、海洋、云、植被、阴影、后处理和性能调度由引擎组在此基础上替换，接口见 contracts/world.ts。
import * as THREE from 'three';
import type { CameraState, Cut, Events, Mount, MountOptions, Quality, TexSet, World, WorldModule } from '../../contracts/world.ts';
import { D2R, R, dirToLL, llToDir, site, type V3 } from '../shared/geo.ts';
import { decodeHeights, Terrain } from '../shared/terrain.ts';
import { patches } from '../scenes/ground.ts';
import { assets } from './assets.ts';
import { JobPool } from './jobs.ts';
import { faceDir, GRID, type TileReq, type TileRes } from './tasks.ts';

const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export async function createWorld(canvas: HTMLCanvasElement, modules: WorldModule[]): Promise<World> {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true, stencil: false });
  renderer.info.autoReset = false; renderer.shadowMap.enabled = false;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, .5, 1e9); cam.matrixAutoUpdate = false;
  const sun = norm(llToDir(75, 18)); // v0 固定太阳，正午偏西，照亮主舞台
  const light = new THREE.DirectionalLight(0xfff2dd, 3.2); light.position.set(...sun).multiplyScalar(1000); scene.add(light, light.target);
  const hemi = new THREE.HemisphereLight(0xa9c6e8, 0x6b6252, .9); scene.add(hemi);
  // 先画到 HDR 目标再做色调映射。反向深度必须配 32 位浮点深度缓冲，默认画布只有 24 位定点，远近同框会闪。
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.FloatType) });
  const post = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: rt.texture } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;uniform sampler2D t;void main(){vec3 c=texture2D(t,v).rgb;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);gl_FragColor=sRGBTransferOETF(vec4(clamp(c,0.,1.),1.));}' }));
  const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); post.frustumCulled = false; postScene.add(post);

  // ── 地形数据
  const [loB, hiB] = await Promise.all([assets.bytes('assets/earth/height_lo.bin'), assets.bytes('assets/earth/height_hi.bin')]);
  const pool = new JobPool(Math.max(2, Math.min(5, (navigator.hardwareConcurrency || 8) - 3)));
  const [lo, hi] = await Promise.all([decodeHeights(loB.slice(0)), decodeHeights(hiB.slice(0)), pool.all('earth:init', { lo: loB, hi: hiB })]) as [any, any, any];
  const terrain = new Terrain(lo, hi, patches);
  const colTex = async (n: string, wrap: boolean) => { const t = new THREE.Texture(await assets.image(n)); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = 8; t.needsUpdate = true; return t; };
  const [cLo, cHi] = await Promise.all([colTex('assets/earth/color_lo.webp', true), colTex('assets/earth/color_hi.webp', false)]);

  let chapter = 700, quality: Quality = 'high', time = 0, frame = 0;
  const listeners = new Map<string, Set<(v: any) => void>>();
  const emit = (k: string, v: unknown) => listeners.get(k)?.forEach(f => { try { f(v); } catch (e) { console.error(e); } });

  // ── 镜头：注视点（地面方向 + 高度）+ 距离 + 朝向 + 倾角
  const view = { dir: norm(llToDir(109.6, 32.75)), h: 0, dist: 1.6e7, heading: 0, tilt: 0 };
  const camera: CameraState = { pos: [0, 0, 0], forward: [0, 0, -1], up: [0, 1, 0], fovY: 50 * D2R, viewW: 1, viewH: 1, alt: 0, agl: 0, moving: false };
  let flight: { t: number; T: number; a: typeof view; b: typeof view; ok: () => void } | undefined, lastMove = 0;
  const groundDir = (d: V3) => terrain.sample(d, chapter, terrain.near(d, 0), { h: 0, water: 0, veg: 1, surf: 0, surfW: 0 }, 4);
  const surfaceDir = (d: V3) => { const g = groundDir(d); return Math.max(g.h, g.water > -1e8 ? g.water : 0); };
  const placeCamera = () => {
    const u = view.dir; let e = cross([0, 1, 0], u); e = norm(Math.hypot(...e) < 1e-6 ? [1, 0, 0] : e); const n = cross(u, e), ch = Math.cos(view.heading), sh = Math.sin(view.heading);
    const f: V3 = [n[0] * ch + e[0] * sh, n[1] * ch + e[1] * sh, n[2] * ch + e[2] * sh], ct = Math.cos(view.tilt), st = Math.sin(view.tilt), rr = R + view.h;
    for (let i = 0; i < 3; i++) { camera.pos[i] = u[i] * rr + (u[i] * ct - f[i] * st) * view.dist; camera.forward[i] = -u[i] * ct + f[i] * st; camera.up[i] = f[i] * ct + u[i] * st; }
    let L = Math.hypot(...camera.pos), d = norm(camera.pos), g = L < R + 12000 ? surfaceDir(d) : 0; const min = R + g + 1.7; if (L < min) { for (let i = 0; i < 3; i++) camera.pos[i] *= min / L; L = min; }
    camera.alt = L - R; camera.agl = L - R - g;
    const F = camera.forward, U = camera.up, X = cross(F, U); cam.matrix.set(X[0], U[0], -F[0], 0, X[1], U[1], -F[1], 0, X[2], U[2], -F[2], 0, 0, 0, 0, 1); cam.matrixWorld.copy(cam.matrix); cam.matrixWorldInverse.copy(cam.matrix).invert();
    const near = Math.max(.1, camera.agl * .02); if (Math.abs(cam.near - near) > near * .05) { cam.near = near; cam.far = 1e10; cam.updateProjectionMatrix(); }
  };
  const rayDir = (px: number, py: number): V3 => { const x = (px / camera.viewW * 2 - 1) * Math.tan(camera.fovY / 2) * cam.aspect, y = (1 - py / camera.viewH * 2) * Math.tan(camera.fovY / 2), F = camera.forward, U = camera.up, X = cross(F, U); return norm([F[0] + X[0] * x + U[0] * y, F[1] + X[1] * x + U[1] * y, F[2] + X[2] * x + U[2] * y]); };
  const hitGround = (px: number, py: number): V3 | undefined => {
    const r = rayDir(px, py), o = camera.pos; let h = view.h, p: V3 | undefined;
    for (let k = 0; k < 8; k++) { const b = dot(o, r), c = dot(o, o) - (R + h) ** 2, q = b * b - c; if (q < 0) return p; const s = -b - Math.sqrt(q); if (s < 0) return p; p = [o[0] + r[0] * s, o[1] + r[1] * s, o[2] + r[2] * s]; const n = surfaceDir(norm(p)); if (Math.abs(n - h) < .5) break; h = n; } return p;
  };
  const rotTo = (a: V3, b: V3) => { const c = cross(a, b), s = Math.hypot(...c); if (s < 1e-14) return; const k = norm(c), t = Math.atan2(s, dot(a, b)), v = view.dir, kv = cross(k, v), d = dot(k, v) * (1 - Math.cos(t)); view.dir = norm([v[0] * Math.cos(t) + kv[0] * Math.sin(t) + k[0] * d, v[1] * Math.cos(t) + kv[1] * Math.sin(t) + k[1] * d, v[2] * Math.cos(t) + kv[2] * Math.sin(t) + k[2] * d]); };
  const stop = () => { flight?.ok(); flight = undefined; lastMove = performance.now(); };
  let drag: { b: number; x: number; y: number; g?: V3 } | undefined, zoomT = 0, zoomAt: [number, number] = [0, 0];
  canvas.addEventListener('pointerdown', e => { stop(); canvas.setPointerCapture(e.pointerId); drag = { b: e.button === 0 && (e.ctrlKey || e.shiftKey) ? 2 : e.button, x: e.offsetX, y: e.offsetY, g: hitGround(e.offsetX, e.offsetY) }; });
  canvas.addEventListener('pointermove', e => { if (!drag) return; lastMove = performance.now(); const dx = e.offsetX - drag.x, dy = e.offsetY - drag.y; drag.x = e.offsetX; drag.y = e.offsetY;
    if (drag.b === 0) { const g = hitGround(e.offsetX, e.offsetY); if (g && drag.g) { rotTo(norm(g), norm(drag.g)); placeCamera(); } } else { view.heading += dx * .004; view.tilt = Math.max(0, Math.min(1.52, view.tilt - dy * .004)); } });
  canvas.addEventListener('pointerup', () => { drag = undefined; }); canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { e.preventDefault(); stop(); zoomT += Math.max(-1.5, Math.min(1.5, e.deltaY * (e.deltaMode ? 16 : 1) / 240)); zoomAt = [e.offsetX, e.offsetY]; }, { passive: false });
  const stepCamera = (dt: number) => {
    if (flight) { const f = flight; f.t += dt / f.T; const k = Math.min(1, f.t), s = k * k * k * (k * (k * 6 - 15) + 10), a = f.a, b = f.b, w = Math.acos(Math.max(-1, Math.min(1, dot(a.dir, b.dir)))), far = Math.max(0, Math.log(w * R * 1.4 / Math.max(a.dist, b.dist))) * 4 * s * (1 - s);
      view.dist = Math.exp(Math.log(a.dist) * (1 - s) + Math.log(b.dist) * s + far); view.dir = w < 1e-9 ? [...b.dir] : norm([0, 1, 2].map(i => (a.dir[i] * Math.sin((1 - s) * w) + b.dir[i] * Math.sin(s * w)) / Math.sin(w)) as V3); view.heading = a.heading + (b.heading - a.heading) * s; view.tilt = a.tilt + (b.tilt - a.tilt) * s; view.h = a.h + (b.h - a.h) * s; lastMove = performance.now(); if (k >= 1) { flight = undefined; f.ok(); } }
    else if (Math.abs(zoomT) > 1e-4) { const q = zoomT * Math.min(1, dt * 9); zoomT -= q; const before = hitGround(...zoomAt); view.dist = Math.max(3, Math.min(6e8, view.dist * Math.exp(q))); placeCamera(); if (before && camera.alt < 3e7) { const after = hitGround(...zoomAt); if (after) rotTo(norm(after), norm(before)); } lastMove = performance.now(); }
    if (!flight) view.h += (surfaceDir(view.dir) - view.h) * Math.min(1, dt * 6); placeCamera(); camera.moving = performance.now() - lastMove < 180;
  };

  // ── 地块四叉树：子级没就绪就继续画父级，画面不会出现空洞
  interface Node { f: number; l: number; x: number; y: number; dir: V3; size: number; kids?: Node[]; mesh?: THREE.Mesh; water?: THREE.Mesh; res?: { center: V3; radius: number }; ac?: AbortController; used: number; dirty?: boolean }
  const mk = (f: number, l: number, x: number, y: number): Node => { const s = 2 / 2 ** l; return { f, l, x, y, dir: faceDir(f, -1 + (x + .5) * s, -1 + (y + .5) * s), size: s * R, used: 0 }; };
  const roots = [0, 1, 2, 3, 4, 5].map(f => mk(f, 0, 0, 0)), tiles = new THREE.Group(); scene.add(tiles); const live = new Set<Node>();
  const W = GRID + 3, idx = new Uint16Array((W - 1) ** 2 * 6); for (let j = 0, k = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; idx[k++] = a; idx[k++] = a + 1; idx[k++] = a + W; idx[k++] = a + 1; idx[k++] = a + W + 1; idx[k++] = a + W; }
  const index = new THREE.BufferAttribute(idx, 1), blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true;
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x1b3f4f, roughness: .18, metalness: 0, transparent: true, opacity: .86 });
  const groundMat = (r: TileRes) => { const H = hi, m = new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0 }), ov = r.overlay ? new THREE.Texture(r.overlay) : blank; if (r.overlay) { ov.flipY = false; ov.colorSpace = THREE.SRGBColorSpace; ov.anisotropy = 8; ov.needsUpdate = true; }
    m.userData.ov = r.overlay ? ov : undefined; const B = r.hi ? [H.lon0, H.lat1, 1 / (H.lon1 - H.lon0), 1 / (H.lat1 - H.lat0)] : [-180, 90, 1 / 360, 1 / 180];
    m.onBeforeCompile = s => { s.uniforms.ov = { value: ov }; s.uniforms.base = { value: r.hi ? cHi : cLo }; s.uniforms.box = { value: new THREE.Vector4(...B) };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 ll;attribute vec2 tuv;varying vec2 vLL,vTuv;uniform vec4 box;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLL=vec2((ll.x-box.x)*box.z,(box.y-ll.y)*box.w);vTuv=tuv;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vLL,vTuv;uniform sampler2D ov,base;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=texture2D(base,vLL).rgb*1.6;vec4 o_=texture2D(ov,vTuv);diffuseColor.rgb=mix(diffuseColor.rgb,o_.rgb,o_.a);'); }; m.customProgramCacheKey = () => 'ground0'; return m; };
  const build = (n: Node) => { if (n.ac) return; const ac = n.ac = new AbortController(), req: TileReq = { face: n.f, level: n.l, x: n.x, y: n.y, chapter };
    pool.run<TileRes>('earth:tile', req, { priority: 100 - n.l, signal: ac.signal }).then(r => pool.upload(() => { if (n.ac !== ac) return; n.ac = undefined; drop(n); n.dirty = false;
      const g = new THREE.BufferGeometry(); g.setIndex(index); g.setAttribute('position', new THREE.BufferAttribute(r.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(r.nor, 3)); g.setAttribute('ll', new THREE.BufferAttribute(r.ll, 2)); g.setAttribute('tuv', new THREE.BufferAttribute(r.uv, 2)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), r.radius);
      n.mesh = new THREE.Mesh(g, groundMat(r)); n.mesh.visible = false; tiles.add(n.mesh); n.res = { center: r.center, radius: r.radius };
      if (r.water) { const w = new THREE.BufferGeometry(); w.setIndex(index); w.setAttribute('position', new THREE.BufferAttribute(r.water, 3)); const nn = new Float32Array(r.water.length); for (let i = 0; i < nn.length; i++) nn[i] = (r.water[i] + r.center[i % 3]) / R; w.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); w.boundingSphere = g.boundingSphere; n.water = new THREE.Mesh(w, waterMat); n.water.visible = false; tiles.add(n.water); }
      live.add(n); }, 50 - n.l)).catch(e => { if (n.ac === ac) n.ac = undefined; if (e?.name !== 'AbortError') console.error(e); }); };
  const drop = (n: Node) => { for (const m of [n.mesh, n.water]) if (m) { tiles.remove(m); m.geometry.dispose(); if (m === n.mesh) { const x = m.material as THREE.Material; (x.userData.ov as THREE.Texture | undefined)?.dispose(); x.dispose(); } } n.mesh = n.water = undefined; live.delete(n); };
  const visit = (n: Node): void => {
    n.used = frame; const c = n.dir, p = camera.pos, L = Math.hypot(...p), rr = R + Math.max(0, Math.min(9000, view.h)), d = Math.hypot(p[0] - c[0] * rr, p[1] - c[1] * rr, p[2] - c[2] * rr);
    const horizon = Math.acos(Math.min(1, R / L)) + n.size * .75 / R + .055, a = Math.acos(Math.max(-1, Math.min(1, dot(c, p) / L))), seen = a < horizon;
    if (!n.mesh || n.dirty) build(n); const want = n.l < 17 && seen && d < n.size * 2.1;
    if (want && n.mesh) { n.kids ??= [0, 1, 2, 3].map(i => mk(n.f, n.l + 1, n.x * 2 + (i & 1), n.y * 2 + (i >> 1))); let ok = true; for (const k of n.kids) { k.used = frame; if (!k.mesh) { ok = false; build(k); } } if (ok) { for (const k of n.kids) visit(k); return; } }
    if (n.mesh && seen) for (const m of [n.mesh, n.water]) if (m) { m.visible = true; m.position.set(n.res!.center[0] - p[0], n.res!.center[1] - p[1], n.res!.center[2] - p[2]); }
  };
  const prune = (n: Node) => { if (!n.kids) return; for (const k of n.kids) prune(k); if (n.kids.every(k => frame - k.used > 240 && !k.kids)) { for (const k of n.kids) { k.ac?.abort(); k.ac = undefined; drop(k); } n.kids = undefined; } else for (const k of n.kids) if (k.ac && frame - k.used > 30) { k.ac.abort(); k.ac = undefined; } };

  // ── 挂载物
  interface M { o: THREE.Object3D; w: V3; r: number; minPx: number; vis: boolean; rot: number[] } const mounts = new Set<M>(), root = new THREE.Group(); scene.add(root);
  const updateMounts = () => { const p = camera.pos, F = camera.forward, k = camera.viewH / 2 / Math.tan(camera.fovY / 2); for (const m of mounts) { const x = m.w[0] - p[0], y = m.w[1] - p[1], z = m.w[2] - p[2], d = Math.hypot(x, y, z); const v = m.vis && x * F[0] + y * F[1] + z * F[2] > -m.r && (d < m.r || m.r * 2 * k / d > m.minPx) && (d < 5e4 || dot(m.w, p) > (R * R) * .98); m.o.visible = v; if (v) { const b = m.rot; m.o.matrix.set(b[0], b[3], b[6], x, b[1], b[4], b[7], y, b[2], b[5], b[8], z, 0, 0, 0, 1); m.o.matrixWorldNeedsUpdate = true; } } };
  const texCache = new Map<string, TexSet>(); const texInfo = (await assets.json<Record<string, { metres: number }>>('assets/tex/tex.json')) ?? {};
  const ray = new THREE.Raycaster();

  const world: World = {
    camera, scene, renderer, assets, jobs: pool, sun, get chapter() { return chapter; }, get time() { return time; }, get quality() { return quality; }, site,
    groundAt: (key, x, z) => terrain.heightAt(site(key), x, z, chapter),
    mount(o, key, x, y, z, opt: MountOptions) { const f = site(key), m: M = { o, w: f.toWorld(x, y, z), r: opt.radius, minPx: opt.minPx ?? 1.5, vis: true, rot: f.basis(x, z) }; o.matrixAutoUpdate = false; root.add(o); mounts.add(m);
      const h: Mount = { object: o, get visible() { return m.vis; }, set visible(v) { m.vis = v; }, move(a, b, c) { m.w = f.toWorld(a, b, c); m.rot = f.basis(a, c); }, dispose() { root.remove(o); mounts.delete(m); } }; o.userData.mount = { siteKey: key }; return h; },
    tex(name) { let t = texCache.get(name); if (t) return t; const L = (s: string, srgb: boolean) => { const x = new THREE.Texture(); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 8; if (srgb) x.colorSpace = THREE.SRGBColorSpace; assets.image(`assets/tex/${name}_${s}.webp`).then(b => pool.upload(() => { x.image = b; x.needsUpdate = true; }), e => console.error(e)); return x; };
      t = { map: L('c', true), normalMap: L('n', false), ormMap: L('o', false), metres: texInfo[name]?.metres ?? 2 }; texCache.set(name, t); return t; },
    setCut(c: Cut | undefined) { emit('cut', c); },
    setChapter(ch) { if (ch === chapter) return; const a = chapter; chapter = ch; const hit = patches.filter(p => p.changesAt?.some(c => (a < c) !== (ch < c))); if (hit.length) for (const n of live) { if (new Terrain(lo, hi, hit).near(n.dir, n.size * .75 / R).length) n.dirty = true; } for (const m of modules) m.setChapter?.(ch); emit('chapter', ch); },
    flyTo(t) { stop(); const dir = 'siteKey' in t ? site(t.siteKey).dir(t.x, t.z) : llToDir(t.lon, t.lat), h = surfaceDir(dir) + ('siteKey' in t ? t.y ?? 0 : 0), b = { dir: norm(dir), h, dist: t.distance ?? 900, heading: (t.heading ?? 0) * D2R, tilt: (t.tilt ?? 45) * D2R }; const w = Math.acos(Math.min(1, dot(b.dir, view.dir))); return new Promise(ok => { flight = { t: 0, T: 1.2 + Math.min(3.5, Math.abs(Math.log(b.dist / view.dist)) * .22 + w * 1.5), a: { ...view, dir: [...view.dir] }, b, ok }; }); },
    project(w) { const v = new THREE.Vector4(w[0] - camera.pos[0], w[1] - camera.pos[1], w[2] - camera.pos[2], 1), d = Math.hypot(v.x, v.y, v.z); v.applyMatrix4(cam.matrixWorldInverse); const depth = -v.z; v.applyMatrix4(cam.projectionMatrix); const x = (v.x / v.w + 1) / 2 * camera.viewW, y = (1 - v.y / v.w) / 2 * camera.viewH; const o = camera.pos, r = norm([w[0] - o[0], w[1] - o[1], w[2] - o[2]]), b = dot(o, r), q = b * b - (dot(o, o) - (R - 200) ** 2), hid = q > 0 && -b - Math.sqrt(q) > 0 && -b - Math.sqrt(q) < d - 300; return { x, y, depth, visible: depth > 0 && !hid && x > -50 && y > -50 && x < camera.viewW + 50 && y < camera.viewH + 50 }; },
    pick(px, py) { const r = rayDir(px, py); ray.ray.origin.set(0, 0, 0); ray.ray.direction.set(...r); ray.near = 0; ray.far = 1e9; const h = ray.intersectObjects(root.children.filter(o => o.visible), true)[0]; let o: THREE.Object3D | null | undefined = h?.object; while (o && !o.userData.id && o.parent && o.parent !== root) o = o.parent; const w: V3 | undefined = h ? [camera.pos[0] + h.point.x, camera.pos[1] + h.point.y, camera.pos[2] + h.point.z] : hitGround(px, py); return w && { world: w, object: h?.object, id: o?.userData.id }; },
    on(k, fn) { let s = listeners.get(k); if (!s) listeners.set(k, s = new Set()); s.add(fn as any); return () => s!.delete(fn as any); }, emit: emit as any,
  };

  const resize = () => { const w = canvas.clientWidth || innerWidth || 1280, h = canvas.clientHeight || innerHeight || 720, d = Math.min(1.5, devicePixelRatio || 1); if (camera.viewW === w && camera.viewH === h) return; camera.viewW = w; camera.viewH = h; renderer.setPixelRatio(d); renderer.setSize(w, h, false); rt.setSize(Math.round(w * d), Math.round(h * d)); cam.aspect = w / h; cam.near = 0; };
  let last = performance.now(); const times: number[] = [];
  const tick = (now: number) => {
    const dt = Math.min(.1, (now - last) / 1000); times.push(now - last); if (times.length > 600) times.shift(); last = now; time += dt; frame++; resize(); stepCamera(dt); for (const n of live) { n.mesh!.visible = false; if (n.water) n.water.visible = false; } for (const r of roots) visit(r); if (frame % 30 === 0) for (const r of roots) prune(r);
    for (const m of modules) try { m.update?.(world, dt); } catch (e) { console.error(m.id, e); } pool.flush(camera.moving ? 3 : 6); updateMounts(); renderer.info.reset();
    renderer.setRenderTarget(rt); renderer.setClearColor(0x05070a, 1); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.render(postScene, postCam);
  };
  renderer.setAnimationLoop(tick);
  (window as any).dbg = { view, terrain, pool, live, mounts, tick: () => tick(performance.now()), ll: () => dirToLL(view.dir), stats: () => { const s = [...times].sort((a, b) => a - b); return { p50: s[s.length >> 1], p95: s[s.length * .95 | 0], p99: s[s.length * .99 | 0], max: s.at(-1), calls: renderer.info.render.calls, tris: renderer.info.render.triangles, tiles: live.size, pending: pool.pending }; }, set: (o: Partial<typeof view>) => { stop(); Object.assign(view, o); placeCamera(); },
    shot: async (name: string) => { tick(performance.now()); const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d')!.drawImage(canvas, 0, 0); await fetch('/shot?name=' + name, { method: 'POST', body: c.toDataURL('image/jpeg', .88) }); return [c.width, c.height]; } };
  return world;
}
