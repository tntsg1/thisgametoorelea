// 开挖面的显示：四面岩壁和坑底。用引擎的标准材质受光；坑的边界移动时整面平移，只重算坑沿一圈的高度。
import * as THREE from 'three';
import type { Mount, World } from '../../contracts/world.ts';
import { cutKey } from '../engine/lighting.ts';
import { site } from '../shared/geo.ts';
import { REACH, type Bench, type Dig, type Part } from './rock.ts';
export class Pit {
  private dig: Dig; private dim = false; /** 坑周围地面高度网格的格距、起点和格数 */ private G: { s: number; x0: number; z1: number; nx: number; nz: number };
  private group = new THREE.Group(); private mount?: Mount; private sides: { g: THREE.Group; rim: { a: THREE.BufferAttribute; y0: Float32Array; u: number[]; w: number }[]; at: number; /** 已按精确高度校正过的位置 */ exact: number }[] = []; private floors = [new THREE.Group(), new THREE.Group()]; /** 岩壁之间互相反射的阳光，背阴面靠它看清 */ readonly fill = { value: new THREE.Vector3() }; private box = { value: new THREE.Vector4() }; private deep = { value: 0 }; private mats = new Map<string, THREE.MeshStandardMaterial>(); private avg: Record<string, { avg: number[] }> = {};
  constructor(private w: World, private key: string, private cx: number, private base: number, private cz: number, spec?: { bench?: Bench[]; clear?: number; dig?: Dig; tone?: string }) {
    /* 整座山剖开：侧壁全压暗，高出洞口的部分也一样 */ this.dim = spec?.tone === 'solid'; const D = this.dig = spec?.dig ?? REACH, s0 = D.extra > 200 ? 4 : 2.5, x0 = -D.h - D.extra - 15, z1 = D.h + D.extra + 15; this.G = { s: s0, x0, z1, nx: Math.ceil((D.east + D.extra + 15 - x0) / s0) + 1, nz: Math.ceil((z1 + Math.max(D.h, D.south ?? 0) + D.extra + 15) / s0) + 1 };
    for (let i = 0; i < 4; i++) { const g = new THREE.Group(); g.visible = false; this.sides.push({ g, rim: [], at: 1e9, exact: 1e9 }); this.group.add(g); } for (const f of this.floors) { f.visible = false; this.group.add(f); } this.mount = w.mount(this.group, key, cx, base, cz, { radius: D.extra > 200 ? Math.max(1100, (Math.max(D.h, D.east) + D.extra) * 1.42) : 620, castShadow: false, cut: false });
    this.refresh(); void (async () => { this.avg = await w.assets.json<Record<string, { avg: number[] }>>('assets/tex/tex.json') ?? {}; for (let s = 0; s < 6; s++) w.jobs.run<Part[]>('vault:rock', { side: s, bench: s === 4 ? spec?.bench : undefined, clear: spec?.clear, dig: spec?.dig }, { priority: 60 - s }).then(ps => { for (const p of ps) w.jobs.upload(() => this.add(s, p), 30); w.jobs.upload(() => { if (!--this.left) void w.warm(this.group).then(() => { this.warm = true; }); }, 30); }).catch(e => console.error('岩壁生成失败', e)); })();
  }
  private blocks: { m: THREE.Mesh; s: number; t: Float32Array; ledge?: number; west?: boolean }[] = []; /** 坑沿比入口高出多少 */ private lift = 0; private left = 6; /** 六块都传进显存、地面高度也算好了；在这之前坑壁由引擎代画，不留黑坑 */ get ready() { if (!this.can) return false; if (!this.shown && (!this.w.drawable || /* 不朝着镜头的几面不画，材质也就编译不了，只等正在画的这几面 */ this.blocks.every(b => !b.m.parent!.visible || this.w.drawable!((b.m.material as THREE.Material[])[0])))) this.shown = true; return this.shown; } private warm = false; /** 能交给引擎画了。交出去以后着色器可能还要再编译一次，编译好之前引擎代画的坑壁要留着，否则从坑里能一直望到地球背面 */ private get can() { return !this.left && !!this.land && this.warm; } private shown = false;
  /** 坑周围的地面高度网格，在 Worker 里一次算好。坑沿移动时插值，停下后再取一行精确值 */ private land?: Float32Array;
  /** 章节变化会改动地形，需要重算 */
  refresh() { const { s, x0, z1, nx, nz } = this.G; void this.w.groundGrid(this.key, this.cx + x0, this.cz - z1, s, s, nx, nz).then(h => { this.land = h; this.rev++; for (const S of this.sides) S.at = S.exact = 1e9; if (this.last) this.rims(); }).catch(e => console.error('坑沿高度计算失败', e)); }
  /** 地面高度算过几次 */ rev = 0;
  /** 一块范围里最高的地面比入口高多少 */
  peak(x0: number, z0: number, x1: number, z1: number): number { if (!this.land) return 0; const { s, x0: X, z1: Z, nx, nz } = this.G, c = (v: number, n: number) => Math.min(n - 1, Math.max(0, v)); let m = -1e9; for (let j = c(Math.floor((z0 + Z) / s), nz); j <= c(Math.ceil((z1 + Z) / s), nz); j++) for (let i = c(Math.floor((x0 - X) / s), nx); i <= c(Math.ceil((x1 - X) / s), nx); i++) m = Math.max(m, this.land[j * nx + i]); return m - this.base; }
  private height(x: number, z: number) { const { s: STEP, x0: X0, z1: Z1, nx: NX, nz: NZ } = this.G, a = Math.min(NX - 1.001, Math.max(0, (x - X0) / STEP)), b = Math.min(NZ - 1.001, Math.max(0, (z + Z1) / STEP)), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * NX + i, h = this.land!; return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + NX] * (1 - u) + h[k + NX + 1] * u) * v; }
  /** 越深天光越少，坑壁压暗，让室内的灯光成为主角。颜色全由顶点色决定，贴图只提供明暗和凹凸：取两种尺度的亮度，除以平均值后减弱对比。坑界以外的部分裁掉 */
  private mat(t: Part['tex'], clip = false): THREE.MeshStandardMaterial {
    const key = t + +clip; let m = this.mats.get(key); if (m) return m; const g2 = this.w.tex('gravel'), a2 = this.avg.gravel?.avg ?? [.3, .3, .3], l2 = a2[0] * .3 + a2[1] * .6 + a2[2] * .1, x = t === 'steel' ? undefined : this.w.tex(t), a = this.avg[t]?.avg ?? [.3, .3, .3], l = a[0] * .3 + a[1] * .6 + a[2] * .1; m = new THREE.MeshStandardMaterial({ ...(x ? { map: x.map, normalMap: x.normalMap } : {}), roughness: x ? .93 : .55, metalness: x ? 0 : .5, vertexColors: true }); m.color.setScalar(.5); m.normalScale.set(.9, .9);
    m.onBeforeCompile = q => { q.uniforms.uFill = this.fill; q.uniforms.uDeep = clip ? this.deep : { value: 0 }; q.uniforms.uBox = this.box; if (clip) q.uniforms.uMap2 = { value: g2.map }; q.vertexShader = q.vertexShader.replace('void main() {', 'varying vec4 vQ;\nvoid main() {\nvQ=vec4(position.xz,normal.y,position.y);'); q.fragmentShader = q.fragmentShader.replace('void main() {', `uniform vec3 uFill;uniform float uDeep;uniform vec4 uBox;uniform sampler2D uMap2;varying vec4 vQ;\nvoid main() {${clip ? '\nif(vQ.x<uBox.x||vQ.y<uBox.y||vQ.x>uBox.z||vQ.y>uBox.w)discard;' : ''}`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (this.dim ? 'diffuseColor.rgb*=.17;' : '') + 'diffuseColor.rgb*=uDeep>0.?mix(.075,1.,exp(-uDeep/9.)):mix(.055,1.,exp(min(0.,vQ.w+2.)/10.));diffuseColor.rgb*=mix(vec3(1.),vec3(1.2,1.,.76),smoothstep(-14.,-70.,vQ.w));totalEmissiveRadiance += diffuseColor.rgb * uFill;');
      if (x) q.fragmentShader = q.fragmentShader.replace('#include <map_fragment>', `{vec3 w=vec3(.3,.6,.1);float a=dot(texture2D(map,vMapUv).rgb,w),b=dot(texture2D(map,vMapUv*4.3+.37).rgb,w);float k=(a*.5+b*.5)/${l.toFixed(4)};${clip ? `float e=smoothstep(.86,.6,vQ.z);vec2 su=vec2(vQ.x+vQ.y*.83,-vQ.w)/13.;k=mix(k,(dot(texture2D(map,su).rgb,w)*.5+dot(texture2D(map,su*4.3+.37).rgb,w)*.5)/${l.toFixed(4)},e);float f=smoothstep(.7,.93,vQ.z);k=mix(k,(dot(texture2D(uMap2,vQ.xy/2.6).rgb,w)*.6+dot(texture2D(uMap2,vQ.xy/9.1).rgb,w)*.4)/${l2.toFixed(4)},f*.85);` : ''}diffuseColor.rgb*=mix(1.,clamp(k,.2,2.4),${t === 'cliff' ? '.66' : '.85'});}`); }; m.customProgramCacheKey = () => 'pit' + +this.dim + key + cutKey(m); this.mats.set(key, m); return m;
  }
  private add(s: number, p: Part) {
    const g = new THREE.BufferGeometry(), a = new THREE.BufferAttribute(p.pos, 3); g.setAttribute('position', a); g.setAttribute('normal', new THREE.BufferAttribute(p.nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(p.uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(p.col, 4, true)); g.setIndex(new THREE.BufferAttribute(p.idx, 1)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, [this.mat(p.tex, s > 3)]); m.raycast = () => {}; m.receiveShadow = true; m.frustumCulled = false; this.blocks.push({ m, s, t: p.tiles, ledge: p.ledge, west: p.west }); (s < 4 ? this.sides[s].g : this.floors[s - 4]).add(m);
    for (const b of [...Object.values(g.attributes), g.index!]) if (b !== a) (b as THREE.BufferAttribute).onUpload(function (this: THREE.BufferAttribute) { (this as any).array = new (this.array.constructor as any)(0); }); this.w.prime(g); // 坑沿高度还要改，只留位置
    if (s > 3 || !p.rim) return; const S = this.sides[s], d = s % 2 ? 0 : 2; let W = 1; while (W * 3 < p.pos.length && p.pos[W * 3 + d] > p.pos[(W - 1) * 3 + d]) W++; const y0 = new Float32Array(p.pos.length / 3), u: number[] = []; for (let i = 0; i < y0.length; i++) y0[i] = p.pos[i * 3 + 1]; for (let i = 0; i < W; i++) u.push(p.pos[i * 3 + d]); S.rim.push({ a, y0, u, w: W }); S.at = 1e9;
  }
  /** box：相对避难所中心的 [x0, 坑底, z0, x1, 顶, z1]；eye 用来隐藏背对镜头的一侧 */
  set(B: number[], eye: THREE.Vector3, all: boolean) {
    const at = this.at = [B[0], B[2], B[3], B[5]]; this.mount!.visible = this.can; this.box.value.set(B[0], B[2], B[3], B[5]); this.floors[0].visible = all; this.floors[1].visible = !all; this.floors[1].position.y = B[1]; this.floors[0].position.y = B[1] - this.dig.bed; this.deep.value = -B[1]; this.face(eye);
    this.last = true; this.rims();
  }
  private last = false;
  /** 移动过的岩壁：整面平移，坑沿贴合地面 */
  private rims() {
    if (!this.land) return; const at = this.at; for (let i = 0; i < 4; i++) { const S = this.sides[i], v = at[i], z = i % 2 === 1; z ? S.g.position.z = v : S.g.position.x = v; if (S.at === v || !S.rim.length) continue; S.at = v; const [lo, hi] = [at[z ? 0 : 1] - 12, at[z ? 2 : 3] + 12]; this.rim(i, S.rim[0].u.map(u => { const c = Math.min(Math.max(u, lo), hi); return z ? this.height(c, v) : this.height(v, c); })); }
  }
  private rim(i: number, h: ArrayLike<number>) { for (let j = 0; j < h.length; j++) this.lift = Math.max(this.lift, Math.abs(h[j] - this.base)); for (const { a, y0, w } of this.sides[i].rim) { const arr = a.array as Float32Array; for (let k = 0, j = 0; k < y0.length; k++, j = j + 1 === w ? 0 : j + 1) arr[k * 3 + 1] = y0[k] + (h[j] - this.base + .05) * Math.max(0, 1 + y0[k] / 26); a.needsUpdate = true; } }
  /** 坑停住以后，用和地形完全一致的高度校正坑沿，消除插值误差 */
  private settle() {
    if (this.land) this.sides.forEach((S, i) => { if (!S.rim.length || S.exact === S.at) return; const v = S.exact = S.at, z = i % 2 === 1, { u, w } = S.rim[0], d = (u[w - 1] - u[0]) / (w - 1); void (z ? this.w.groundGrid(this.key, this.cx + u[0], this.cz + v, d, 1, w, 1) : this.w.groundGrid(this.key, this.cx + v, this.cz + u[0], 1, d, 1, w)).then(h => { if (S.at === v) this.rim(i, h); }).catch(() => { S.exact = 1e9; }); });
  }
  private at = [0, 0, 0, 0]; hide() { this.mount!.visible = false; }
  /** 坑没有移动的帧调用：背对镜头的岩壁不画 */
  still(eye: THREE.Vector3) { /* 坑先停住、岩壁后备好时，这里才把它交给引擎；不交就永远编译不完 */ this.mount!.visible = this.can; this.settle(); this.face(eye); }
  private face(eye: THREE.Vector3) { this.cull(eye); this.sides.forEach((S, i) => { const e = i % 2 ? eye.z : eye.x; S.g.visible = i !== this.dig.bare && (i < 2 ? e > this.at[i] - 2 : e < this.at[i] + 2); }); }
  /** 每一块岩壁只提交看得见的部分：坑界以外的（藏在没挖开的土里，或者着色时会被裁掉）和镜头外的都不画 */
  private cull(eye: THREE.Vector3) {
    const c = this.w.camera, f = site(this.key), b = f.basis(this.cx, this.cz), o = f.toWorld(this.cx, this.base, this.cz), L = (v: ArrayLike<number>) => [0, 3, 6].map(i => b[i] * v[0] + b[i + 1] * v[1] + b[i + 2] * v[2]), F = L(c.forward), U = L(c.up), X = [F[1] * U[2] - F[2] * U[1], F[2] * U[0] - F[0] * U[2], F[0] * U[1] - F[1] * U[0]], P = L([c.pos[0] - o[0], c.pos[1] - o[1], c.pos[2] - o[2]]), v = Math.tan(c.fovY / 2) * 1.01, h = v * c.viewW / c.viewH, kv = 1 / Math.hypot(1, v), kh = 1 / Math.hypot(1, h), [x0, z0, x1, z1] = this.at;
    for (const { m, s, t, ledge, west } of this.blocks) {
      const g = m.geometry, q = (s < 4 ? this.sides[s].g : this.floors[s - 4]).position; g.clearGroups(); let a = 0, n = 0; if (ledge === undefined || (west ? eye.x > ledge : eye.x < ledge)) for (let i = 0; i < t.length; i += 10) {
        if (s > 3 ? t[i + 6] > x1 || t[i + 7] < x0 || t[i + 8] > z1 || t[i + 9] < z0 : s % 2 ? t[i + 6] > x1 + 2 || t[i + 7] < x0 - 2 : t[i + 8] > z1 + 2 || t[i + 9] < z0 - 2) continue;
        const r = t[i + 5] + 1 + (s < 4 && t[i + 3] + t[i + 5] > -26 ? this.lift : 0), x = t[i + 2] + q.x - P[0], y = t[i + 3] + q.y - P[1], z = t[i + 4] + q.z - P[2], d = x * F[0] + y * F[1] + z * F[2]; if (d < -r || (Math.abs(x * X[0] + y * X[1] + z * X[2]) - d * h) * kh > r || (Math.abs(x * U[0] + y * U[1] + z * U[2]) - d * v) * kv > r) continue;
        if (n && a + n === t[i]) n += t[i + 1]; else { if (n) g.addGroup(a, n, 0); a = t[i]; n = t[i + 1]; }
      }
      if (n) g.addGroup(a, n, 0); m.visible = g.groups.length > 0;
    }
  }
  dispose() { this.mount?.dispose(); this.group.traverse(o => (o as THREE.Mesh).geometry?.dispose()); for (const m of this.mats.values()) m.dispose(); }
}
