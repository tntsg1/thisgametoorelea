// 把一批几何和贴图分几帧交给显卡，全部传完才算好。一块近处的城区有 5–10 MB，一次传完要占掉大半帧。
import * as THREE from 'three';

export type Sendable = THREE.BufferGeometry | THREE.Texture | undefined;
type Att = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
interface Part { bytes: number; index: boolean; att?: Att; tex?: THREE.Texture }
interface Batch { geos: THREE.BufferGeometry[]; parts: Part[]; sent: Set<object>; signal?: AbortSignal; ok(done: boolean): void }
const raw = (a: Att) => ((a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute ? (a as THREE.InterleavedBufferAttribute).data : a as THREE.BufferAttribute).array;

export class Sender {
  private queue: Batch[] = []; private tmp = new THREE.BufferGeometry(); /** 累计传了多少字节 */ sent = 0;
  /** draw：把一个几何交给 Three.js 走一遍上传，不画任何东西；texture：上传一张贴图 */
  constructor(private draw: (g: THREE.BufferGeometry) => void, private texture: (t: THREE.Texture) => void) { this.tmp.boundingSphere = new THREE.Sphere(); }
  /** 还没传的字节数 */ get waiting() { let n = 0; for (const b of this.queue) for (const p of b.parts) n += p.bytes; return n; }
  /** 排队上传。传完得到 true；中途取消得到 false，已经传上去的会收回，调用方不用再管 */
  send(list: Sendable[], signal?: AbortSignal): Promise<boolean> {
    const geos: THREE.BufferGeometry[] = [], parts: Part[] = [], seen = new Set<object>();
    for (const q of list) {
      if (!q) continue; if ((q as THREE.Texture).isTexture) { const t = q as THREE.Texture; parts.push({ bytes: (t.image as { data?: ArrayBufferView }).data?.byteLength ?? 0, index: false, tex: t }); continue; }
      const g = q as THREE.BufferGeometry; geos.push(g); for (const a of Object.values(g.attributes) as Att[]) if (!seen.has(a)) { seen.add(a); parts.push({ bytes: raw(a).byteLength, index: false, att: a }); } if (g.index && !seen.has(g.index)) { seen.add(g.index); parts.push({ bytes: g.index.array.byteLength, index: true, att: g.index }); }
    }
    return new Promise(ok => this.queue.push({ geos, parts, sent: new Set(), signal, ok }));
  }
  /** 每帧调用一次。先排队的先传，每帧至少传一项 */
  run(budget: number) {
    let n = 0; while (this.queue.length) {
      const b = this.queue[0]; if (b.signal?.aborted) { this.queue.shift(); this.cancel(b); continue; }
      const p = b.parts[0]; if (p) { if (n && n + p.bytes > budget) break; b.parts.shift(); n += p.bytes; if (p.tex) this.texture(p.tex); else this.one(p); b.sent.add(p.tex ?? p.att!); if (b.parts.length) continue; }
      this.queue.shift(); for (const g of b.geos) this.draw(g); /* 数据都在显卡上了，这一步只是登记，以后 dispose 才收得回来 */ b.ok(true);
    } this.sent += n;
  }
  /** 显卡上下文丢失后，传了一半的都作废 */
  clear() { for (const b of this.queue.splice(0)) b.ok(false); }
  private one(p: Part) { const t = this.tmp; t.attributes = {}; t.index = null; if (p.index) t.setIndex(p.att as THREE.BufferAttribute); else t.attributes.position = p.att!; this.draw(t); t.attributes = {}; t.index = null; }
  /** 没传的摘掉，传过的登记后收回 */
  private cancel(b: Batch) { for (const g of b.geos) { for (const k of Object.keys(g.attributes)) if (!b.sent.has(g.attributes[k])) g.deleteAttribute(k); if (g.index && !b.sent.has(g.index)) g.index = null; this.draw(g); g.dispose(); } for (const q of b.sent) if ((q as THREE.Texture).isTexture) (q as THREE.Texture).dispose(); b.ok(false); }
}
