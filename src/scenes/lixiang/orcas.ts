// 虎鲸运输机的绘制：最多三架，一次实例化。班次和姿态在 orca.ts。
import * as THREE from 'three';
import type { Mount, World } from '../../../contracts/world.ts';
import { DECK } from '../city/sites/lixiang/plan.ts';
import type { Craft } from './craft.ts';
import { bend, craftGeometry, craftMaterial } from './fleet.ts';
import { KEY } from './holo.ts';
import { AX, SHIPS, flight, slot, type Pad } from './orca.ts';

const TIP = [`uniform vec2 uAx[2];`, `\n vCt=vec3(1.);vCn=vec3(iQ.y*(1.+.12*sin(iQ.z*40.)));bool oN=aK.w>.2;vec2 oA=uAx[aK.w>.6?1:0];float oT=-iQ.x*1.5708;mat2 oM=mat2(cos(oT),sin(oT),-sin(oT),cos(oT));if(oN)objectNormal.yz=oM*objectNormal.yz;`, ` if(oN)transformed.yz=oM*(position.yz-oA)+oA;`] as [string, string, string];

export class Orcas {
  private m: THREE.InstancedMesh; private q: THREE.InstancedBufferAttribute; private mount: Mount; private mat: THREE.MeshStandardMaterial; private o = new Float32Array(3); shown = 0; bytes: number;
  constructor(private w: World, private P: Pad[], c: Craft, glow: { value: THREE.Vector2 }) {
    const g = craftGeometry(c), m = this.mat = craftMaterial(glow, TIP), f = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { s.uniforms.uAx = { value: AX.map(a => new THREE.Vector2(a[0], a[1])) }; f.call(m, s, r); }; m.name = '虎鲸运输机';
    this.q = new THREE.InstancedBufferAttribute(new Float32Array(SHIPS * 4), 4); this.q.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iQ', this.q); const M = this.m = new THREE.InstancedMesh(g, m, SHIPS); M.count = 0; M.frustumCulled = false; M.instanceMatrix.setUsage(THREE.DynamicDrawUsage); M.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 30000); M.receiveShadow = true; M.castShadow = false; M.userData.noShadow = true; this.mount = w.mount(M, KEY, 0, DECK, 0, { radius: 30000, castShadow: false }); this.bytes = c.p.length * 9;
  }
  /** p 是镜头的城市坐标。九公里外不画 */
  update(p: number[]) {
    const t = this.w.time, M = this.m.instanceMatrix.array, Q = this.q.array, { o } = this; let n = 0; if (this.P.length >= SHIPS) for (let k = 0; k < SHIPS; k++) {
      const [i, s] = slot(this.P.length, k, t), f = flight(this.P[i], s); if (!f || Math.hypot(f.x - p[0], f.y - p[1], f.z - p[2]) > 9000) continue; bend(f.x, f.y, f.z, o); const C = Math.cos(f.pitch), N = Math.sin(f.pitch), dx = f.hx * C, dz = f.hz * C, e = n * 16;
      M.set([-f.hz, 0, f.hx, 0, -f.hx * N, C, -f.hz * N, 0, -dx, -N, -dz, 0, o[0], o[1], o[2], 1], e); Q.set([f.tilt, f.power, t % 97, 1], n * 4); n++;
    }
    this.m.count = this.shown = n; this.m.visible = n > 0; if (n) { this.m.instanceMatrix.needsUpdate = true; this.q.needsUpdate = true; }
  }
  set visible(v: boolean) { this.mount.visible = v; }
  dispose() { this.mount.dispose(); this.m.geometry.dispose(); this.m.dispose(); this.mat.dispose(); }
}
