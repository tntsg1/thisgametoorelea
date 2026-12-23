// 开挖面的显示：四面岩壁和坑底。用引擎的标准材质受光；坑的边界移动时整面平移，只重算坑沿一圈的高度。
import * as THREE from 'three';
import type { Mount, World } from '../../contracts/world.ts';
import type { Part } from './rock.ts';
export class Pit {
  private group = new THREE.Group(); private mount?: Mount; private sides: { g: THREE.Group; rim: { a: THREE.BufferAttribute; y0: Float32Array; u: number[]; w: number }[]; at: number }[] = []; private floors = [new THREE.Group(), new THREE.Group()]; /** 岩壁之间互相反射的阳光，背阴面靠它看清 */ readonly fill = { value: new THREE.Vector3() }; private box = { value: new THREE.Vector4() }; private mats = new Map<string, THREE.MeshStandardMaterial>(); private avg: Record<string, { avg: number[] }> = {};
  constructor(private w: World, private key: string, private cx: number, private base: number, private cz: number) {
    for (let i = 0; i < 4; i++) { const g = new THREE.Group(); g.visible = false; this.sides.push({ g, rim: [], at: 1e9 }); this.group.add(g); } for (const f of this.floors) { f.visible = false; this.group.add(f); } this.mount = w.mount(this.group, key, cx, base, cz, { radius: 620, castShadow: false, cut: false });
    void (async () => { this.avg = await w.assets.json<Record<string, { avg: number[] }>>('assets/tex/tex.json') ?? {}; for (let s = 0; s < 6; s++) w.jobs.run<Part[]>('vault:rock', { side: s }, { priority: 60 - s }).then(ps => { for (const p of ps) w.jobs.upload(() => this.add(s, p), 30); w.jobs.upload(() => { this.left--; }, 30); }).catch(e => console.error('岩壁生成失败', e)); })();
  }
  private left = 6; /** 六块都传进显存了；在这之前坑壁由引擎代画，不留黑坑 */ get ready() { return !this.left; }
  /** 颜色全由顶点色决定，贴图只提供明暗和凹凸：取两种尺度的亮度，除以平均值后减弱对比。坑界以外的部分裁掉 */
  private mat(t: Part['tex'], clip = false): THREE.MeshStandardMaterial {
    const key = t + +clip; let m = this.mats.get(key); if (m) return m; const g2 = this.w.tex('gravel'), a2 = this.avg.gravel?.avg ?? [.3, .3, .3], l2 = a2[0] * .3 + a2[1] * .6 + a2[2] * .1, x = t === 'steel' ? undefined : this.w.tex(t), a = this.avg[t]?.avg ?? [.3, .3, .3], l = a[0] * .3 + a[1] * .6 + a[2] * .1; m = new THREE.MeshStandardMaterial({ map: x?.map, normalMap: x?.normalMap, roughness: x ? .93 : .55, metalness: x ? 0 : .5, vertexColors: true }); m.color.setScalar(.5); m.normalScale.set(.9, .9);
    m.onBeforeCompile = q => { q.uniforms.uFill = this.fill; q.uniforms.uBox = this.box; if (clip) q.uniforms.uMap2 = { value: g2.map }; q.vertexShader = q.vertexShader.replace('void main() {', 'varying vec3 vQ;\nvoid main() {\nvQ=vec3(position.xz,normal.y);'); q.fragmentShader = q.fragmentShader.replace('void main() {', `uniform vec3 uFill;uniform vec4 uBox;uniform sampler2D uMap2;varying vec3 vQ;\nvoid main() {${clip ? '\nif(vQ.x<uBox.x||vQ.y<uBox.y||vQ.x>uBox.z||vQ.y>uBox.w)discard;' : ''}`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uFill;');
      if (x) q.fragmentShader = q.fragmentShader.replace('#include <map_fragment>', `{vec3 w=vec3(.3,.6,.1);float a=dot(texture2D(map,vMapUv).rgb,w),b=dot(texture2D(map,vMapUv*4.3+.37).rgb,w);float k=(a*.5+b*.5)/${l.toFixed(4)};${clip ? `float f=smoothstep(.7,.93,vQ.z);k=mix(k,(dot(texture2D(uMap2,vQ.xy/2.6).rgb,w)*.6+dot(texture2D(uMap2,vQ.xy/9.1).rgb,w)*.4)/${l2.toFixed(4)},f*.85);` : ''}diffuseColor.rgb*=mix(1.,clamp(k,.2,2.4),${t === 'cliff' ? '.66' : '.85'});}`); }; m.customProgramCacheKey = () => 'pit' + key; this.mats.set(key, m); return m;
  }
  private add(s: number, p: Part) {
    const g = new THREE.BufferGeometry(), a = new THREE.BufferAttribute(p.pos, 3); g.setAttribute('position', a); g.setAttribute('normal', new THREE.BufferAttribute(p.nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(p.uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(p.col, 4, true)); g.setIndex(new THREE.BufferAttribute(p.idx, 1)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, this.mat(p.tex, s > 3)); m.raycast = () => {}; m.receiveShadow = true; (s < 4 ? this.sides[s].g : this.floors[s - 4]).add(m);
    if (s > 3 || !p.rim) return; const S = this.sides[s], d = s % 2 ? 0 : 2; let W = 1; while (W * 3 < p.pos.length && p.pos[W * 3 + d] > p.pos[(W - 1) * 3 + d]) W++; const y0 = new Float32Array(p.pos.length / 3), u: number[] = []; for (let i = 0; i < y0.length; i++) y0[i] = p.pos[i * 3 + 1]; for (let i = 0; i < W; i++) u.push(p.pos[i * 3 + d]); S.rim.push({ a, y0, u, w: W }); S.at = 1e9;
  }
  /** box：相对避难所中心的 [x0, 坑底, z0, x1, 顶, z1]；eye 用来隐藏背对镜头的一侧 */
  set(B: number[], eye: THREE.Vector3, all: boolean) {
    const at = this.at = [B[0], B[2], B[3], B[5]]; this.mount!.visible = this.ready; this.box.value.set(B[0], B[2], B[3], B[5]); this.floors[0].visible = all; this.floors[1].visible = !all; this.floors[1].position.y = B[1]; this.face(eye);
    for (let i = 0; i < 4; i++) { const S = this.sides[i], v = at[i], z = i % 2 === 1; z ? S.g.position.z = v : S.g.position.x = v; if (S.at === v || !S.rim.length) continue; S.at = v;
      const top = new Map<number, number>(); for (const { a, y0, u, w } of S.rim) { const arr = a.array as Float32Array; for (let j = 0; j < w; j++) { let h = top.get(u[j]); if (h === undefined) { const c = Math.min(Math.max(u[j], at[z ? 0 : 1] - 12), at[z ? 2 : 3] + 12); top.set(u[j], h = this.w.groundAt(this.key, this.cx + (z ? c : v), this.cz + (z ? v : c)) - this.base + .05); } for (let k = j; k < y0.length; k += w) { const q = Math.max(0, 1 + y0[k] / 26); arr[k * 3 + 1] = y0[k] + h * q; } } a.needsUpdate = true; } }
  }
  private at = [0, 0, 0, 0]; hide() { this.mount!.visible = false; }
  /** 背对镜头的岩壁不画 */
  face(eye: THREE.Vector3) { this.sides.forEach((S, i) => { const e = i % 2 ? eye.z : eye.x; S.g.visible = i < 2 ? e > this.at[i] - 2 : e < this.at[i] + 2; }); }
  dispose() { this.mount?.dispose(); this.group.traverse(o => (o as THREE.Mesh).geometry?.dispose()); for (const m of this.mats.values()) m.dispose(); }
}
