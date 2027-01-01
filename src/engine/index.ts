// 引擎入口：把地形、镜头、大气、光照、阴影、成像串成每帧流程。接口见 contracts/world.ts。
import { baked } from './baked.ts';
import { OVER } from '../shared/overlay.ts';
import * as THREE from 'three';
import type { CameraState, Cut, Events, Mount, MountOptions, Quality, Settings, Stage, TexSet, World, WorldModule } from '../../contracts/world.ts';
import { anchorAt, D2R, R, dirToLL, llToDir, site, type V3 } from '../shared/geo.ts';
import { dot, len, norm } from '../shared/vec.ts';
import { Controls, Rig, aimH, type View } from './camera.ts';
import { decodeIsles, ISLE_FILES, isleRivers, joinIsles } from '../shared/isles.ts';
import { PROVINCES, riverSpans, Terrain, waterTop, type GroundX, type HeightGrid } from '../shared/terrain.ts';
import { buildRivers, Rivers, type RiverSrc } from '../shared/water.ts';
import riverSrc from '../../world/rivers.json';
import { patches } from '../scenes/ground.ts';
import { assets } from './assets.ts';
import { JobPool } from './jobs.ts';
import { Provinces } from './provinces.ts';
import { customised, cutMark, EU, LU } from './lighting.ts';
import { Atmosphere, AU, SKY_DRAW } from './atmosphere.ts';
import { sky as ephem } from './ephem.ts';
import { CutAway } from './cut.ts';
import { dive } from '../shared/abyss.ts';
import { Dive, SeaFx, SeaLamps } from './dive.ts';
import { Reef } from './reef.ts';
import { Ground } from './ground.ts';
import { meter } from './meter.ts';
import { Post } from './post.ts';
import { Pass, sorts } from './gl.ts';
import { Shadows } from './shadows.ts';
import { COMMON, U } from './shared.ts';
import { GpuTimer } from './timer.ts';
import { Vram } from './vram.ts';
import { fallback, Gate } from './gate.ts';
import { Swap } from './swap.ts';
import { Clouds, CU } from './clouds.ts';
import { aloft, banked, drift, tale, veiled, WeatherState } from './weather.ts';
import { heavenAt, mistAt } from '../shared/heaven.ts';
import { Veg, VU } from './veg.ts';
import { Prepass, probes } from './prepass.ts';
import { NightLights } from './nightlights.ts';
import { LampMap } from './lampmap.ts';
import { Scaler } from './scaler.ts';
import { Sender } from './sender.ts';
import { PER_FRAME, Uploader, bytesOf } from './uploader.ts';

export async function createWorld(canvas: HTMLCanvasElement, modules: WorldModule[]): Promise<World> {
  const ctx = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }) as WebGL2RenderingContext, vram = new Vram(ctx); // 画布只接收最后的合成，不需要自己的深度
  const renderer = new THREE.WebGLRenderer({ canvas, context: ctx, antialias: false, reversedDepthBuffer: true, stencil: false, depth: false });
  // Three.js 按像素着色器的上限（16 张）发警告；地面的顶点着色器另用两张，合计要按两者相加的上限算
  (renderer.capabilities as { maxTextures: number }).maxTextures = ctx.getParameter(ctx.MAX_COMBINED_TEXTURE_IMAGE_UNITS);
  // 只用来触发上传的空物体：画 0 个三角形
  const primer = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ vertexShader: 'void main(){gl_Position=vec4(2.,2.,2.,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(0.);}', depthTest: false, depthWrite: false })), primeScene = new THREE.Scene(); primer.frustumCulled = false; primer.matrixAutoUpdate = primeScene.matrixAutoUpdate = false; primeScene.add(primer);
  const prime = (g: THREE.BufferGeometry) => { const { start, count } = g.drawRange; g.setDrawRange(0, 0); primer.geometry = g; const rt = renderer.getRenderTarget(), ac = renderer.autoClear, on = gate.on; gate.on = false; renderer.autoClear = false; renderer.setRenderTarget(null); renderer.render(primeScene, cam); renderer.setRenderTarget(rt); renderer.autoClear = ac; gate.on = on; g.setDrawRange(start, count); }, sender = new Sender(prime, t => renderer.initTexture(t)); renderer.domElement.addEventListener('webglcontextrestored', () => sender.clear());
  const lampMap = new LampMap(), gate = Pass.gate = new Gate(renderer); let shLate = false;
  { const q = sorts((renderer.state.buffers.depth as any).getReversed?.() ?? false); renderer.setOpaqueSort(q.opaque as any); renderer.setTransparentSort(q.transparent as any); } renderer.info.autoReset = false; renderer.debug.checkShaderErrors = location.hostname === 'localhost' && !location.search.includes('bench'); renderer.shadowMap.enabled = false;
  const scene = new THREE.Scene(), overlay = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, .15, 1e13); cam.matrixAutoUpdate = false;
  const sun: V3 = [0, 0, 1], moon: V3 = [0, 0, -1], atm = new Atmosphere(renderer), post = new Post(renderer), shadows = new Shadows(renderer), gpu = new GpuTimer(renderer); fallback.set(shadows.matCut, shadows.mat);
  // 天空画在所有不透明物体之后，只填空白像素；透明物体再叠在它上面
  const skyGeo = new THREE.BufferGeometry(); skyGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const skyMesh = new THREE.Mesh(skyGeo, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthWrite: false, uniforms: LU, vertexShader: 'out vec3 d;void main(){d=vec3((position.xy+projectionMatrix[2].xy)/vec2(projectionMatrix[0][0],projectionMatrix[1][1]),-1.)*mat3(viewMatrix);gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: COMMON + 'in vec3 d;out vec4 o;\n#include <lighting>\n' + SKY_DRAW + 'void main(){vec3 r=normalize(d);if(uDive.x>.5){o=vec4(airW(vec3(0),r*2e4),1.);return;}vec4 c=skyBg(r,jitN());if(uCutOn>.5&&uSpace<.5&&sph(uCam*1e-3,r,RG).x>0.){float hh=(min(1.,uCutS.w+12./uCutS.y)+1.)*.5;vec3 q=uCutM[3].xyz,k=1./(mat3(uCutM)*r);q.y+=1.-hh;vec3 e=abs(k)*vec3(1.,hh,1.),n=-k*q-e,f=-k*q+e;if(max(max(n.x,n.y),max(n.z,0.))<min(f.x,min(f.y,f.z)))c.rgb*=.02;}o=vec4(min(c.rgb,vec3(3e4)),c.a);}' })); skyMesh.frustumCulled = false; skyMesh.matrixAutoUpdate = false; skyMesh.renderOrder = 1e6; skyMesh.name = 'sky'; scene.add(skyMesh);

  // 着色器编译占第一次打开的大半时间：启动时就一起交给显卡，解码高程的同时在后台编译
  const ahead = Pass.ahead(renderer);
  // ── 地形数据：只有主线程存高程，Worker 按需拿裁剪好的小块
  const pool = new JobPool(Math.max(2, Math.min(6, (navigator.hardwareConcurrency || 8) - 3)));
  const dec = async (n: string) => { const b = await assets.bytes(n); return pool.run<HeightGrid[]>('earth:decode', b, { transfer: [b] }); };
  const [lo, hi] = await Promise.all([dec('assets/earth/height_lo.bin'), dec('assets/earth/height_hi.bin')]);
  performance.mark('高程解好'); const spare = await ahead;
  performance.mark('提前编译好'); const terrain = new Terrain(lo[0], hi[0], patches), ground = new Ground(renderer, pool, terrain, lo, hi); scene.add(ground.group);
  const clouds = new Clouds(renderer, d => terrain.sample(d, 700, terrain.near(d, 0), { h: 0, water: 0, veg: 1, surf: 0, surfW: 0 }, 4).h), weather = new WeatherState(), veg = new Veg(renderer, ground), prepass = new Prepass(), scaler = new Scaler(), uploader = new Uploader(prepass.mat); scene.add(clouds.shell, veg.group);
  { const old = renderer.getRenderTarget(), t = new THREE.WebGLRenderTarget(4, 4); renderer.setRenderTarget(t); renderer.compile(scene, cam); void Pass.warm(renderer); renderer.setRenderTarget(old); t.dispose(); } // 只提交，最后开始画之前再等
  /* 粗河道只在各省的精细河网以外起作用。常驻的省现在就读，别的等镜头靠近 */ const provs = new Provinces(pool, assets, terrain, ground); ground.pending = () => provs.loading;
  { const q = buildRivers(riverSrc as unknown as RiverSrc[], (a, b) => terrain.raw(a, b), undefined, riverSpans()); terrain.rivers = new Rivers(q); await pool.all('earth:rivers', q); { const b = joinIsles(await Promise.all(ISLE_FILES.map(n => assets.bytes(`assets/earth/${n}.bin`)))); terrain.isles = await decodeIsles(b); isleRivers(terrain.isles, terrain.rivers); await pool.all('earth:isles', b); } const first = Promise.all(PROVINCES.filter(p => p.keep).map(p => provs.load(p.id))); while (provs.loading.length) { pool.flush(50); await Promise.race([first, new Promise(ok => setTimeout(ok, 4))]); } await first; }
  performance.mark('河流建好'); await ground.load(assets); performance.mark('底图好'); await veg.load(assets); spare(); performance.mark('植被图好');

  let chapter = 700, time = 0, frame = 0, hour = 12, night = 0; /** 室内测光 */ const room = { lit: 0, enclosed: false, pale: 0 };
  const settings: Settings = { weather: 'auto', look: 'cinematic', photo: false, quality: 'high' };
  const listeners = new Map<string, Set<(v: any) => void>>();
  const emit = (k: string, v: unknown) => listeners.get(k)?.forEach(f => { try { f(v); } catch (e) { console.error(e); } });

  provs.changed = (p, on) => { if (!on) return; ground.renew(p); emit('terrain', { lon0: p.lon0, lon1: p.lon1, lat0: p.lat0, lat1: p.lat1 }); };
  // ── 镜头
  const camera: CameraState = { pos: [0, 0, 0], forward: [0, 0, -1], up: [0, 1, 0], fovY: 50 * D2R, viewW: 1, viewH: 1, alt: 0, agl: 0, moving: false };
  const tmpG: GroundX = { h: 0, water: 0, veg: 1, surf: 0, surfW: 0 }, surfaceDir = (d: ArrayLike<number>) => { const g = terrain.sample(d, chapter, terrain.near(d, 0), tmpG, 4); const bed = Math.max(g.h, terrain.deck(d)), top = waterTop(g); /* 珊瑚城一带镜头能一直降到海床，别处停在水面 */ return top <= bed ? bed : top === 0 ? top + (bed - top) * dive(d) : top; }, sea = new Dive(), seaLamps = new SeaLamps(), seaFx = new SeaFx(renderer, LU), reef = new Reef(veg, ground); scene.add(reef.group);
  const pit = new CutAway(ground.uniforms, (f, x, z) => terrain.heightAt(f, x, z, chapter)); scene.add(pit.mesh);
  const rig = new Rig({ ground: d => pit.ground(d) ?? surfaceDir(d), pit: p => pit.hold(p), sea: d => dive(d) > 0 }), ctl = new Controls(rig, canvas), home = anchorAt('qingquan', 1e9) ?? { site: site('qingquan:'), x: 0, z: 0 };
  rig.set({ dir: home.site.dir(home.x, home.z), h: 0, dist: 1.6e7, heading: 0, tilt: 0 });
  const placeCamera = () => {
    rig.write(camera); const F = camera.forward, U = camera.up, X = rig.right; cam.matrix.set(X[0], U[0], -F[0], 0, X[1], U[1], -F[1], 0, X[2], U[2], -F[2], 0, 0, 0, 0, 1); cam.matrixWorld.copy(cam.matrix); cam.matrixWorldInverse.copy(cam.matrix).invert();
  };

  const lon0 = dirToLL(home.site.dir(home.x, home.z)).lon;

  // ── 挂载物
  interface M { o: THREE.Object3D; w: V3; r: number; minPx: number; vis: boolean; rot: number[]; cast: boolean; show: boolean; at: number; n: number; cut: boolean; late: boolean } const mounts = new Set<M>(), root = new THREE.Group(); scene.add(root);
  const place = (m: M) => { if (m.at === frame) return; m.at = frame; const p = camera.pos, b = m.rot; m.o.matrix.set(b[0], b[3], b[6], m.w[0] - p[0], b[1], b[4], b[7], m.w[1] - p[1], b[2], b[5], b[8], m.w[2] - p[2], 0, 0, 0, 1); m.o.matrixWorldNeedsUpdate = true; m.o.updateMatrixWorld(); };
  /** 画在云后面那一遍用的图层，见 MountOptions.late */ const LATE = 5;
  const updateMounts = () => { const p = camera.pos, F = camera.forward, k = camera.viewH / 2 / Math.tan(camera.fovY / 2), /* 水里一公里半以外什么都看不见 */ sight = sea.on ? 1500 : Infinity; for (const m of mounts) { const x = m.w[0] - p[0], y = m.w[1] - p[1], z = m.w[2] - p[2], d = Math.hypot(x, y, z); m.show = m.vis && d - m.r < sight && x * F[0] + y * F[1] + z * F[2] > -m.r && (d < m.r || m.r * 2 * k / d > m.minPx) && (d < 5e4 || dot(m.w, p) > (R * R) * .98); m.o.visible = m.show; if (m.show) place(m); } };
  /** 投影标记：不透明网格进阴影层；镂空和改过顶点的材质用自己的着色器画阴影 */
  const tag = (m: M) => m.o.traverse(o => { const q = o as THREE.Mesh; if (!q.isMesh || o.userData.noShadow) return; const ms = Array.isArray(q.material) ? q.material : [q.material]; if (!m.cast || ms.every(x => x.transparent)) { o.layers.disable(2); return; } o.layers.enable(2); for (const x of ms) if (x.allowOverride && (x.alphaTest > 0 || x.alphaHash || customised(x))) { x.allowOverride = false; x.needsUpdate = true; } });
  /** 剖面盒碰到的建筑：断口露出的背面填上剖面色。地下的物体不受剖面影响 */
  const cutOn = new Set<THREE.Material>(); let cutAt = 0;
  const swap = new Swap(gate, o => { const rt = renderer.getRenderTarget(); renderer.setRenderTarget(post.rt); renderer.compile(o, cam, scene); renderer.setRenderTarget(rt); }, x => { cutOn.add(x); cutMark(x, true); x.needsUpdate = true; }, x => { cutOn.delete(x); cutMark(x, false); x.needsUpdate = true; });
  const mark = (m: M) => m.o.traverse(o => { const q = o as THREE.Mesh; if (!q.isMesh) return; for (const x of Array.isArray(q.material) ? q.material : [q.material]) { if (!m.cut) { if (!x.userData.noCut) { x.userData.noCut = true; x.allowOverride = false; x.needsUpdate = true; } } else if (pit.near(m.w, m.r) && !x.userData.noCut && !x.userData.cutOn) swap.add(q, x); } });
  const mountList: M[] = []; let tagAt = 0; const retag = () => { for (let i = 0; i < 60 && mountList.length; i++) { tagAt = (tagAt + 1) % mountList.length; const m = mountList[tagAt], n = m.o.children.length; if (n !== m.n || frame % 8 === 0) { if (n !== m.n) uploader.add(m.o); m.n = n; tag(m); if (!m.cut || pit.cut) mark(m); } } };
  const shScene = new THREE.Scene(); shScene.overrideMaterial = shadows.mat; shScene.matrixWorldAutoUpdate = false; scene.matrixWorldAutoUpdate = false;
  const drawShadow = (L: V3) => (c: THREE.OrthographicCamera, i: number, r: number, C: V3) => {
    c.layers.set(2); const p = camera.pos, tx = r * 2 / shadows.size; for (const m of mounts) { const x = m.w[0] - p[0] - C[0], y = m.w[1] - p[1] - C[1], z = m.w[2] - p[2] - C[2], t = x * L[0] + y * L[1] + z * L[2]; const v = m.vis && m.cast && m.r > tx * 1.5 && t > -r * 1.5 - m.r && x * x + y * y + z * z - t * t < (r * 1.42 + m.r) ** 2; m.o.visible = v; if (v) place(m); }
    shScene.children = [ground.shadowMesh(i, r, C, L, c.far * .5), ...veg.shadowMeshes(i, r), root]; renderer.render(shScene, c);
  };
  const texCache = new Map<string, TexSet>(); const texInfo = (await assets.json<Record<string, { metres: number }>>('assets/tex/tex.json')) ?? {};
  const ray = new THREE.Raycaster();

  const world: World = {
    camera, scene, overlay, renderer, assets, jobs: pool, sun, get night() { return night; }, get hour() { return hour; }, get weatherNow() { return weather.now; }, settings, get chapter() { return chapter; }, get time() { return time; }, get quality() { return settings.quality; }, site,
    set(p) { const q = settings.quality; Object.assign(settings, p); if ('hour' in p && p.hour !== undefined) settings.hour = ((p.hour % 24) + 24) % 24; applySettings(); if (q !== settings.quality) emit('quality', settings.quality); emit('settings', settings); }, stats: () => stats(),
    groundAt: (key, x, z, soil) => { const f = site(key), h = terrain.heightAt(f, x, z, chapter); return soil ? h : Math.max(h, terrain.deck(f.dir(x, z))); },
    groundGrid: (key, x0, z0, dx, dz, nx, nz) => { const go = () => ground.grid({ key, x0, z0, dx, dz, nx, nz, chapter, detail: 4 }), wait = provs.at(site(key).dir(x0 + dx * nx / 2, z0 + dz * nz / 2)); return wait ? wait.then(go) : go(); },
    groundReady: async (key, x, z) => { await provs.at(site(key).dir(x, z)); },
    mount(o, key, x, y, z, opt: MountOptions) { const f = site(key), m: M = { o, w: f.toWorld(x, y, z), r: opt.radius, minPx: opt.minPx ?? 1.5, vis: true, rot: f.basis(x, z), cast: opt.castShadow !== false, show: false, at: -1, n: o.children.length, cut: opt.cut !== false, late: !!opt.late }; if (m.late) o.traverse(q => q.layers.set(LATE)); o.matrixAutoUpdate = false; root.add(o); mounts.add(m); mountList.push(m); uploader.add(o); tag(m); if (!m.cut || pit.cut) mark(m);
      const h: Mount = { object: o, get visible() { return m.vis; }, set visible(v) { m.vis = v; }, move(a, b, c) { m.w = f.toWorld(a, b, c); m.rot = f.basis(a, c); m.at = -1; }, put(q, b) { m.w = [q[0], q[1], q[2]]; m.rot = b; m.at = -1; }, dispose() { root.remove(o); mounts.delete(m); const i = mountList.indexOf(m); if (i >= 0) mountList.splice(i, 1); } }; o.userData.mount = { siteKey: key }; return h; },
    tex(name) { let t = texCache.get(name); if (t) return t; const L = (s: string, srgb: boolean) => { const x = new THREE.Texture(); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 8; if (srgb) x.colorSpace = THREE.SRGBColorSpace; assets.image(`assets/tex/${name}_${s}.webp`).then(b => pool.upload(() => { x.image = b; x.needsUpdate = true; }), e => console.error(e)); return x; };
      t = { map: L('c', true), normalMap: L('n', false), ormMap: L('o', false), metres: texInfo[name]?.metres ?? 2 }; texCache.set(name, t); return t; },
    prime(...gs) { for (const g of gs) if (g) { uploader.fresh += bytesOf(g); prime(g); } }, send: (list, signal) => sender.send(list, signal),
    drawable: m => gate.ready(m),
    warm(o) { const rt = renderer.getRenderTarget(); renderer.setRenderTarget(post.rt); renderer.compile(o, cam, scene); renderer.setRenderTarget(rt); const ms = new Set<THREE.Material>(); o.traverse(q => { const m = (q as THREE.Mesh).material; if (m) for (const x of [m].flat()) ms.add(x); }); return new Promise(ok => { const t = () => { for (const m of ms) { const p = gate.program(m); if (!p || gate.done(p)) ms.delete(m); } ms.size ? setTimeout(t, 30) : ok(); }; t(); }); },
    lights: (q, key, x, y, z) => lampMap.add(q, key, x, y, z), seaLights: (q, key, x, y, z) => seaLamps.add(q, key, x, y, z),
    baked: (files, o) => baked(renderer, assets, pool, files, o),
    setInterior(lit: number, enclosed = false, pale = 0) { room.lit = Math.min(1, Math.max(0, lit)); room.enclosed = enclosed; room.pale = pale; },
    setCut(c: Cut | undefined) {
      // 盒子连续变化时只补标新碰到的材质，阴影等盒子停下再整体重画；关闭时一次还原
      const was = !!pit.cut; if (!c) { swap.clear(); for (const x of cutOn) { cutMark(x, false); x.needsUpdate = true; } cutOn.clear(); }
      pit.set(c); ground.dig(c ? (w, r, lo, hi) => pit.holds(w, r, lo, hi) : undefined); if (c) for (const m of mounts) mark(m); if (was !== !!c) { ground.setCut(!!c); shScene.overrideMaterial = c ? shadows.matCut : shadows.mat; shadows.invalidate(); cutAt = 0; } else cutAt = performance.now(); emit('cut', c);
    },
    setChapter(ch) { if (ch === chapter) return; const a = chapter; chapter = ch; ground.setChapter(a, ch); pit.refresh(); for (const m of modules) m.setChapter?.(ch); emit('chapter', ch); },
    setStage(s) { const was = !!stage; stage = s; ctl.stop(); ctl.enabled = !s; if (!s) { post.cut(); clouds.cut(); } if (was !== !!s) { clearTimeout(resting); trim(s ? 1 : 0); if (s) resting = setTimeout(() => trim(2), 20e3); } },
    body(b) { ctl.bodies.add(b); return () => { ctl.bodies.delete(b); }; }, skyBody: id => [...ctl.bodies].find(b => b.id === id && (!b.on || b.on())), visit(id, T) { const b = this.skyBody(id); return b && ctl.visit(b, T); },
    flyTo(t) { const dir = norm('siteKey' in t ? site(t.siteKey).dir(t.x, t.z) : llToDir(t.lon, t.lat)), aim = () => 'siteKey' in t && t.y !== undefined ? surfaceDir(dir) + t.y : aimH(surfaceDir, dir, t.distance ?? 900), to: View = { dir, h: aim(), dist: t.distance ?? 900, heading: (t.heading ?? 0) * D2R, tilt: (t.tilt ?? 45) * D2R }; /* 目的地的精细地形在路上才读好：高度随之改准 */ void provs.at(dir, .3)?.then(() => { to.h = aim(); }); /* 展台（图鉴、游戏）占着画面时地图不更新镜头：直接放到目的地，不然永远飞不完 */ if (stage) { const f = ctl.fly(to, .01); ctl.step(.1, performance.now()); return f; } return ctl.fly(to, t.seconds); },
    film(f, lost) { ctl.stop(); if (!f) return; ctl.lost = lost; ctl.drive = dt => { const q = f(dt), s = site(q.siteKey), a = s.toWorld(...q.eye) as V3, b = s.toWorld(...q.at) as V3, F = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), u = norm(a), k = dot(F, u); rig.pos = a; rig.F = F; rig.Up = norm([u[0] - F[0] * k, u[1] - F[1] * k, u[2] - F[2] * k]); rig.fovY = q.fov * D2R; }; },
    project(w) { const v = new THREE.Vector4(w[0] - camera.pos[0], w[1] - camera.pos[1], w[2] - camera.pos[2], 1), d = Math.hypot(v.x, v.y, v.z); v.applyMatrix4(cam.matrixWorldInverse); const depth = -v.z; v.applyMatrix4(cam.projectionMatrix); const x = (v.x / v.w + 1) / 2 * camera.viewW, y = (1 - v.y / v.w) / 2 * camera.viewH; const o = camera.pos, r = norm([w[0] - o[0], w[1] - o[1], w[2] - o[2]]), b = dot(o, r), q = b * b - (dot(o, o) - (R - 200) ** 2), hid = q > 0 && -b - Math.sqrt(q) > 0 && -b - Math.sqrt(q) < d - 300; return { x, y, depth, visible: depth > 0 && !hid && x > -50 && y > -50 && x < camera.viewW + 50 && y < camera.viewH + 50 }; },
    pick(px, py) { const r = rig.ray(px, py); ray.ray.origin.set(0, 0, 0); ray.ray.direction.set(...r); ray.near = 0; ray.far = 1e9; const h = ray.intersectObjects(root.children.filter(o => o.visible), true).find(q => { if (!pit.cut) return true; const m = (q.object as THREE.Mesh).material as THREE.Material; return m?.userData?.noCut || !pit.inside([camera.pos[0] + q.point.x, camera.pos[1] + q.point.y, camera.pos[2] + q.point.z]); }); let o: THREE.Object3D | null | undefined = h?.object; while (o && !o.userData.id && o.parent && o.parent !== root) o = o.parent; const w: V3 | undefined = h ? [camera.pos[0] + h.point.x, camera.pos[1] + h.point.y, camera.pos[2] + h.point.z] : rig.cast(r); return w && { world: w, object: h?.object, id: o?.userData.id }; },
    on(k, fn) { let s = listeners.get(k); if (!s) listeners.set(k, s = new Set()); s.add(fn as any); return () => s!.delete(fn as any); }, emit: emit as any,
  };

  const lamps = new NightLights(world, lampMap);
  const applySettings = () => { const q = settings.quality, P = settings.photo; post.scale = P ? 1 : { low: .6, medium: .7, high: .8, ultra: 1 }[q]; ground.K = P ? 2.6 : { low: 1.6, medium: 1.9, high: 2.1, ultra: 2.4 }[q]; ground.ovMax = { low: 64, medium: 112, high: 160, ultra: 192 }[q]; shadows.enabled = q !== 'low' || P; scaler.on = !P; scaler.reset(); post.aoOn = q !== 'low' || P; post.lookT = settings.look === 'cinematic' ? 1 : 0; clouds.scale = P ? .5 : { low: .34, medium: .34, high: .36, ultra: .45 }[q]; clouds.steps = P ? 64 : { low: 20, medium: 28, high: 34, ultra: 48 }[q]; clouds.beam = P ? 24 : { low: 6, medium: 8, high: 10, ultra: 16 }[q]; veg.range = P ? 1900 : { low: 600, medium: 1000, high: 1500, ultra: 1900 }[q]; veg.clumps = P ? 6500 : { low: 0, medium: 3800, high: 5000, ultra: 6500 }[q]; veg.grass = P ? 60 : { low: 0, medium: 32, high: 48, ultra: 60 }[q]; }; applySettings();
  const resize = () => { const w = canvas.clientWidth || innerWidth || 1280, h = canvas.clientHeight || innerHeight || 720, d = Math.min(1.5, devicePixelRatio || 1), W = Math.round(w * d), H = Math.round(h * d); if (camera.viewW !== w || camera.viewH !== h || post.w !== W) { camera.viewW = w; camera.viewH = h; renderer.setPixelRatio(d); renderer.setSize(w, h, false); rig.w = w; rig.h = h; cam.aspect = w / h; } post.size(W, H); };
  const pv = new THREE.Matrix4(), ipv = new THREE.Matrix4(); let last = performance.now(), cpu = 0, /** 上一帧主线程耗时 */ busy = 0; const times: number[] = [];
  /** 太阳、月亮、主光和夜晚程度 */
  const light = () => {
    const now = new Date(); hour = settings.hour ?? now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600; const e = ephem(now, hour, lon0); for (let i = 0; i < 3; i++) { sun[i] = e.sun[i]; moon[i] = e.moon[i]; } U.uSun.value.set(...sun); AU.uMoon.value.set(...moon); AU.uSid.value.set(Math.cos(e.sid), Math.sin(e.sid));
    const up = norm(camera.pos), s = dot(up, sun), dip = Math.sqrt(Math.max(0, 1 - (R / Math.max(R, R + camera.alt)) ** 2)), k = s > .12 && dip < .1 ? 0 : .011 * (e.phase ** 1.5 + .02); AU.uMoonE.value.set(k * .8, k * .9, k); night = Math.min(1, Math.max(0, (.05 - s) / .14)); night *= night * (3 - 2 * night); night = Math.max(night, sea.dark);
    const mt = meter(s, AU.uSpace.value, room.lit, room.enclosed, room.pale); post.cap.value = mt.cap; post.ref.set(mt.ref, sea.on ? 0 : mt.weight); /* 跟着天上的东西飞进地球的影子：只剩月光和自己的灯，曝光不再往上抬，不然白色的船壳会亮成一片 */ if (ctl.around && s < -dip && camera.alt > 1e5) post.ref.set(7e-4, 1); const useMoon = s < -.012 - dip; EU.uKeyMoon.value = useMoon ? 1 : 0; return { L: useMoon ? moon : sun, on: useMoon ? dot(up, moon) > 0 && k > 1e-4 : true };
  };
  /** 看图鉴时把地图占的显存让出来，见 WorldModule.trim */
  let resting: ReturnType<typeof setTimeout> | undefined; const trim = (l: 0 | 1 | 2) => { for (const m of modules) try { m.trim?.(l); } catch (e) { console.error(m.id, e); } ground.trim(l); if (l) { shadows.free(); lampMap.trim(); } if (l > 1) post.free(); };
  let stage: Stage | undefined; gpu.onFrame = (m, l) => { let t = 0; for (const k in m) t += m[k]; const a = m.gpu_main ?? 0; if (t > .2 && t < 250) scaler.sample(a, t - a, l); };
  const tick = (now: number) => {
    const t0 = performance.now(), dt = Math.min(.1, (now - last) / 1000); times.push(now - last); if (times.length > 900) times.shift(); last = now; time += dt; frame++; gate.frame = frame; resize(); if (stage) { for (const m of modules) if (m.id === 'ui' || m.id === 'gallery' || m.id === 'audio') try { m.update?.(world, dt); } catch (e) { console.error(m.id, e); } uploader.fresh = 0; pool.flush(6, () => uploader.fresh > PER_FRAME * 2); sender.run(PER_FRAME * 2); renderer.info.reset(); gate.on = true; try { stage.render(renderer, dt, canvas.width, canvas.height); } finally { gate.on = false; } return; } camera.moving = ctl.step(dt, now); if (scaler.step(now, dt * 1000, busy, camera.moving, gpu.timed)) gpu.until = Math.max(gpu.until, performance.now() + 60); post.use(scaler.level); gpu.level = post.level; placeCamera(); U.uCam.value.set(...camera.pos); pit.update(camera.pos); if (sea.update(camera, !!pit.hold(camera.pos), !!pit.cut, dt)) { ground.dive = veg.sunk = sea.on; clouds.cut(); clouds.shell.visible = !sea.on; } { const near = camera.alt < 2e4 && dive(norm(camera.pos)) > 0; if (near && camera.alt < 4000) { seaFx.ready(); reef.build(); } else if (camera.alt > 6e4) reef.drop(); seaLamps.update(camera.pos, dt, near); /* 深处本来就暗，自动曝光只补回一部分 */ post.bias = 1 - .5 * Math.min(1, Math.max(0, (sea.depth - 15) / 200)); } if (pit.sweep(camera.pos)) cutAt = performance.now(); U.uTime.value = time % 3600; U.uPix.value = 2 * Math.tan(camera.fovY / 2) / (camera.viewH * renderer.getPixelRatio());
    cam.updateProjectionMatrix(); pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); ipv.copy(pv).invert(); const key = light(); lamps.update(clouds.towns); provs.update(camera.pos, dt); ground.update(camera, pv, chapter, time);
    for (const m of modules) try { m.update?.(world, dt); } catch (e) { console.error(m.id, e); } uploader.fresh = 0; pool.flush(camera.moving ? 3 : 6, () => uploader.fresh > PER_FRAME); sender.run(camera.moving ? 2.5 * 1048576 : PER_FRAME); ground.sync(); retag(); if (vram.total < 2.2e9) uploader.run(renderer); renderer.info.reset(); post.begin(cam, camera.pos);
    gpu.begin('lut'); { const u = norm(camera.pos); const lo = Math.atan2(u[0], u[2]) / D2R, la = Math.asin(u[1]) / D2R, auto = settings.weather === 'auto', date = new Date(); clouds.shift = drift(date.getTime()); clouds.chapter = chapter; weather.update(dt, auto ? tale(lo, la, chapter) ?? 'auto' : settings.weather, hour, la, date, lo, clouds.coverAt(lo, la, clouds.shift)); const hv = mistAt(lo, la, chapter); VU.uDead.value = heavenAt(lo, la, chapter, 1); const w = banked(veiled(auto ? aloft(weather.sky, camera.agl) : weather.sky, hv, camera.agl, camera.alt - camera.agl), lo, la, chapter, camera.agl), n = 1 - Math.min(1, Math.max(0, (camera.alt - 4e4) / 1.6e5)), z = Math.round(w.haze * n * 400) / 400; AU.uHazeS.value.set(z * .94 * w.tint[0], z * .94 * w.tint[1], z * .94 * w.tint[2]); AU.uHazeE.value.setScalar(z + 1e-9); clouds.update(camera.pos, camera.forward, camera.alt, camera.agl, key, w, time, dt, pit.cut?.see); } atm.update(camera.pos, ipv); gpu.next('veg'); veg.update(camera.pos, camera.agl, pv, key.L, time); reef.update(sea.on, camera.agl, chapter, sea.bare || camera.agl - camera.alt > 480); gpu.next('shadow'); if (cutAt && performance.now() - cutAt > 120) { cutAt = 0; shadows.invalidate(); } if (shLate && !gate.waiting) { shLate = false; shadows.invalidate(); } const sk = gate.skipped; EU.uPass.value = 1; gate.on = true; shadows.update(camera.pos, camera.forward, camera.agl, key.L, key.on && sea.dark < 1 /* 一百二十米以下没有直射的阳光，不用画投影 */, ground.version, drawShadow(key.L)); gate.on = false; EU.uPass.value = 0; if (gate.skipped > sk) shLate = true; /* 有物体的投影还没画上，编译好后重画一次 */ gpu.next('main');
    lampMap.update(renderer, camera.pos, camera.forward, camera.agl, night); updateMounts(); swap.step(); for (const o of scene.children) if (o !== root) { if (!o.matrixAutoUpdate) o.matrixWorldNeedsUpdate = true; o.updateMatrixWorld(); } renderer.setRenderTarget(post.rt); renderer.setClearColor(0, 0); let late = false; for (const m of mounts) if (m.show && m.late) late = true; else if (m.show) prepass.add(m.o, cam, !!pit.cut, gate); gate.on = true; renderer.autoClear = !prepass.render(renderer, cam, !!pit.cut); main.pre = renderer.info.render.triangles; renderer.render(scene, cam); gate.on = false; renderer.autoClear = true; main.calls = renderer.info.render.calls; main.tris = renderer.info.render.triangles;
    gpu.next('cloud'); if (sea.on) seaFx.render(post.rt, cam, camera.pos, U.uPix.value); else clouds.render(post.rt, post.base, cam, camera.pos, pv); if (late) { cam.layers.set(LATE); renderer.autoClear = false; renderer.setRenderTarget(post.rt); gate.on = true; renderer.render(scene, cam); gate.on = false; renderer.autoClear = true; cam.layers.set(0); } gpu.next('post'); post.end(cam, camera.pos, pv, dt, camera.moving); if (overlay.children.length) { OVER.tDepth.value = post.rt.depthTexture; OVER.uPx.value.set(1 / post.w, 1 / post.hh); renderer.autoClear = false; renderer.setRenderTarget(null); gate.on = true; renderer.render(overlay, cam); gate.on = false; renderer.autoClear = true; } gpu.end(); look(); busy = performance.now() - t0; cpu += (busy - cpu) * .05;
  };
  // 指针下的真实表面（含楼顶）：每帧异步读一个深度，缩放和拖动以它为准；读数过期就退回地形求交
  const ptr = { x: 0, y: 0, on: false }; let seen: { x: number; y: number; t: number; p?: V3 } | undefined, reading = false; canvas.addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; ptr.on = true; }); canvas.addEventListener('pointerleave', () => { ptr.on = false; });
  const look = () => { if (!ptr.on || reading || camera.agl > 6000) return; if (seen && seen.x === ptr.x && seen.y === ptr.y && !camera.moving && performance.now() - seen.t < 400) return; reading = true; const { x, y } = ptr, r = rig.ray(x, y), p = [...camera.pos] as V3, c = dot(r, camera.forward); post.depth(x / camera.viewW, y / camera.viewH).then(z => { const k = z / c, q: V3 | undefined = Number.isFinite(k) ? [p[0] + r[0] * k, p[1] + r[1] * k, p[2] + r[2] * k] : undefined; /* 能下潜的地方，光标点在海面上算点在海床上，不然缩放到海面就停住了 */ seen = { x, y, t: performance.now(), p: q && Math.abs(len(q) - R) < 1.5 && dive(norm(q)) > 0 ? undefined : q }; }, () => {}).finally(() => { reading = false; }); };
  // 深度图读回来要一两帧：缩放刚开始可能还没有，等它到了再换成准确的点（楼顶、墙面），光标下的东西才不会滑走
  ctl.exact = (x, y) => seen?.p && performance.now() - seen.t < 250 && Math.hypot(seen.x - x, seen.y - y) < 3 ? seen.p : undefined;
  ctl.hit = (x, y) => seen?.p && performance.now() - seen.t < 250 && Math.hypot(seen.x - x, seen.y - y) < 14 ? seen.p : rig.cast(rig.ray(x, y));
  const main = { calls: 0, tris: 0, /** 到深度预绘为止的三角形数 */ pre: 0 }, stats = () => { gpu.until = performance.now() + 4000; const s = [...times].sort((a, b) => a - b), q = (k: number) => s[Math.min(s.length - 1, s.length * k | 0)] ?? 0, r = renderer.info.render; return { fps: 1000 / Math.max(.1, q(.5)), p50: q(.5), p95: q(.95), p99: q(.99), max: s[s.length - 1] ?? 0, calls: r.calls, tris: r.triangles, mainCalls: main.calls, mainTris: main.tris, cpuMs: cpu, gpuMs: gpu.total, ...gpu.ms, scale: post.rt.width / post.w, pending: pool.pending, /** 各省精细地形在主线程占的内存 */ provinceBytes: provs.bytes, ...ground.stat, /** 全部显存（含场景、标注），见 vram.ts */ bytes: vram.total, peakBytes: vram.peak, groundBytes: ground.stat.bytes, programs: renderer.info.programs?.length ?? 0 }; };
  // 着色器先编译好再开始画，避免第一次用到时卡住；剖面版本也一起
  resize(); placeCamera(); renderer.setRenderTarget(post.rt); const dep = new THREE.Scene(); dep.add(...lampMap.probe(), ...probes(shadows.mat), ground.shadowProbe(), ground.topProbe(), veg.shadowProbe(), ...prepass.probe(), seaFx.probe());
  performance.mark('等主着色器'); await Promise.all([renderer.compileAsync(scene, cam), Pass.warm(renderer), renderer.compileAsync(dep, cam), /* 剖开地面的版本也在这时一起编译：几个编译线程同时做，加载几乎不变慢；开始画以后再编译，显卡进程会被占住七秒，画面不动 */ renderer.compileAsync(ground.cutProbe(), cam), clouds.prime(), Pass.prime(renderer, ground.topProbe(), 3)]); performance.mark('主着色器好');
  renderer.setAnimationLoop(tick);
  (window as any).dbg = { gate, vram, provs, world, rig, ctl, terrain, pool, ground, mounts, lamps, lampMap, renderer, U, AU, EU, post, shadows, clouds, weather, veg, reef, prepass, scaler, uploader, sender, gpu, times, tick: () => tick(performance.now()), ll: () => dirToLL(rig.view().dir), stats, set: (o: Partial<View>) => { ctl.stop(); rig.set({ ...rig.view(), ...o }); rig.collide(); placeCamera(); post.cut(); },
    shot: async (name: string) => { tick(performance.now()); const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d')!.drawImage(canvas, 0, 0); await fetch('/shot?name=' + name, { method: 'POST', body: c.toDataURL('image/jpeg', .88) }); return [c.width, c.height]; } };
  return world;
}
