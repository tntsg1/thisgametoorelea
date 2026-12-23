// 能源储备的剖面开关：打开时在塬面上挖开一个盒子，五层洞库依次生成；关上就释放。
import * as THREE from 'three';
import type { Mount, World } from '../../../contracts/world.ts';
import { CityMaterial } from '../city/material.ts';
import { BOX } from './energy.ts';
import { SITE } from './plan.ts';
import { CliffMaterial } from './cliff.ts';
import { lampPoints, lampPools } from './lamps.ts';
import { assemble, type RiftStream } from './stream.ts';
import { STORE, type Made } from './tree.ts';

export class Store {
  on = false; ready = 0; private mat?: CityMaterial; private stone?: CliffMaterial; private pts?: THREE.ShaderMaterial; private pool?: THREE.ShaderMaterial; private list: { mount: Mount; geo: (THREE.BufferGeometry | undefined)[]; mesh?: THREE.Mesh }[] = []; private ac?: AbortController;
  constructor(private w: World, private s: RiftStream) {}
  set(on: boolean) {
    if (on === this.on) return; this.on = on; if (!on) { this.clear(); return; } const w = this.w, s = this.s; if (!s.city || !s.cliff) { this.on = false; return; }
    // 剖面里的东西不能被盒子挖掉，所以要用单独的一套材质；贴图和参数沿用城市那一套，不多占显存
    const m = this.mat = new CityMaterial(w, s.vale), own = { ...m.uniforms }; Object.assign(m.uniforms, s.city.uniforms); for (const k in own) (own[k].value as THREE.Texture)?.dispose?.(); m.near(1e6); const rock = this.stone = new CliffMaterial(w, s.cliff), pts = this.pts = lampPoints(false), pool = this.pool = lampPools(false); pts.uniforms.uPx = s.pts!.uniforms.uPx; w.setCut({ siteKey: SITE, box: [...BOX], walls: false }); const ac = this.ac = new AbortController();
    for (const n of STORE) w.jobs.run<Made>('scenes:rift', { id: n.id }, { priority: 60, signal: ac.signal }).then(r => w.jobs.upload(() => { if (ac.signal.aborted) return; const a = assemble(r, m.get(1, 'solid'), rock.get(1), pts, pool); const mount = w.mount(a.g, SITE, r.x, r.y, r.z, { radius: r.r, castShadow: true, cut: false }); w.prime(...a.list); this.list.push({ mount, geo: a.list, mesh: a.mesh }); this.ready++; }, 20)).catch(e => { if (e?.name !== 'AbortError') console.error('能源储备', n.id, e); });
  }
  private clear() { this.ac?.abort(); this.ac = undefined; for (const q of this.list) { q.mount.dispose(); for (const g of q.geo) g?.dispose(); } this.list = []; this.ready = 0; this.w.setCut(undefined); this.stone?.dispose(); this.pts?.dispose(); this.pool?.dispose(); /* 贴图属于城市材质，这里只丢掉自己的程序引用 */ this.mat = undefined; this.stone = undefined; this.pts = this.pool = undefined; }
  dispose() { if (this.on) this.set(false); }
}
