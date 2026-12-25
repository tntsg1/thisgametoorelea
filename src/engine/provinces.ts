// 各省的精细高程和河网：镜头靠近才读进来，走远了放掉。清单在 src/shared/terrain.ts 的 PROVINCES。
// 顺序是先让每个 Worker 装好河网，再换主线程的高程，最后把相交的地块标成待重建；这期间细地块先不生成，由上级地块顶着，所以画面上不会先出一版粗的再跳一下。
import type { Assets } from '../../contracts/world.ts';
import { D2R, R, dirToLL, llToDir, type V3 } from '../shared/geo.ts';
import { PROVINCES, type Fine, type HeightGrid, type Province, type Terrain } from '../shared/terrain.ts';
import { riverBuffers, type RiverData } from '../shared/water.ts';
import type { JobPool } from './jobs.ts';

/** 一个省的高程、谷地程度、湖面，各级缩小 */
export interface FineSet { id: string; box: Province; pv: HeightGrid[]; tp: HeightGrid[]; lk?: HeightGrid[] }
/** 镜头离省界多近（米）开始读，多远以后放掉；放掉前还要在远处待够 REST 秒，来回飞时不反复读 */
export const NEAR = 1.5e6, FAR = 2.6e6, REST = 25;
type State = 'none' | 'loading' | 'ready' | 'failed';
interface Slot { p: Province; state: State; wait?: Promise<void>; /** 走远了多久 */ away: number; /** 读失败后隔多久再试 */ retry: number; bytes: number }

/** 镜头到省界（地面上）最近一点的直线距离 */
export function reachOf(p: Province, pos: ArrayLike<number>): number {
  const r = Math.hypot(pos[0], pos[1], pos[2]) || 1, { lon, lat } = dirToLL([pos[0] / r, pos[1] / r, pos[2] / r]); let x = lon; if (x < p.lon0 - 180) x += 360; else if (x > p.lon1 + 180) x -= 360;
  const d = llToDir(Math.max(p.lon0, Math.min(p.lon1, x)), Math.max(p.lat0, Math.min(p.lat1, lat))); return Math.hypot(pos[0] - d[0] * R, pos[1] - d[1] * R, pos[2] - d[2] * R);
}

export class Provinces {
  readonly slots: Slot[];
  /** 换好一个省以后调用：重建地块，通知别的模块 */ changed?: (p: Province, loaded: boolean) => void;
  constructor(private pool: Pick<JobPool, 'run' | 'upload' | 'size'>, private assets: Pick<Assets, 'bytes'>, private terrain: Terrain, private ground: { fine: FineSet[] }, list: readonly Province[] = PROVINCES) { this.slots = list.map(p => ({ p, state: 'none', away: 0, retry: 0, bytes: 0 })); }
  /** 有数据但还没读好的省 */
  get loading(): readonly Province[] { return this.busy; } private busy: Province[] = [];
  private mark() { this.busy = this.slots.filter(s => s.state === 'loading').map(s => s.p); }
  /** 锦川和海涯有一段叠着，两份都要 */ private slotsAt(lon: number, lat: number, pad = 0) { return this.slots.filter(s => lon > s.p.lon0 - pad && lon < s.p.lon1 + pad && lat > s.p.lat0 - pad && lat < s.p.lat1 + pad); }
  /** 读一个省。已经在读或读好时返回同一个结果 */
  load(id: string): Promise<void> { const s = this.slots.find(q => q.p.id === id); return s ? this.start(s) : Promise.resolve(); }
  /** 某处的精细地形读好没有；没有就现在开始读，读好（或读不到）时完成 */
  at(dir: ArrayLike<number>, pad = 0): Promise<void> | undefined { const { lon, lat } = dirToLL([dir[0], dir[1], dir[2]] as V3), w = this.slotsAt(lon, lat, pad).filter(s => s.state !== 'ready' && s.state !== 'failed').map(s => this.start(s)); return w.length ? w.length > 1 ? Promise.all(w).then(() => {}) : w[0] : undefined; }
  private start(s: Slot): Promise<void> {
    if (s.wait) return s.wait; s.state = 'loading'; s.away = 0; this.mark(); const p = s.p;
    return s.wait = (async () => {
      try {
        const [h, r] = await Promise.all([this.assets.bytes(`assets/earth/${p.height}.bin`), this.assets.bytes(`assets/earth/${p.streams}.bin`)]);
        // 河网：每个 Worker 各自从原文件建表，主线程用第一个 Worker 建好的那份。比把建好的表逐个复制过去省得多
        const [fine, river] = await Promise.all([
          this.pool.run<{ pv: HeightGrid[]; tp: HeightGrid[]; lk?: HeightGrid[] }>('earth:province', h, { priority: 1e6, transfer: [h] }),
          Promise.all(Array.from({ length: this.pool.size }, (_, i) => this.pool.run<RiverData | undefined>('earth:streams', { id: p.id, b: r, give: !i }, { priority: 1e6, only: i }))).then(a => a[0]!),
        ]);
        const all = [...fine.pv, ...fine.tp, ...fine.lk ?? []]; s.bytes = all.reduce((n, g) => n + g.data.byteLength, 0) + riverBuffers(river).reduce((n, b) => n + b.byteLength, 0);
        await new Promise<void>(ok => this.pool.upload(() => { this.put(p, { id: p.id, box: p, ...fine }, river); s.state = 'ready'; this.mark(); ok(); }, 1e3));
      } catch (e) { console.error(`读不到 ${p.id} 的精细地形，先用粗的`, e); s.state = 'failed'; s.retry = 30; this.mark(); this.drop(s); }
      finally { s.wait = undefined; }
      this.changed?.(p, s.state === 'ready');
    })();
  }
  private put(p: Province, f: FineSet, river: RiverData) {
    this.ground.fine = [...this.ground.fine.filter(q => q.id !== p.id), f]; this.sync(); this.terrain.rivers?.set(p.id, river);
  }
  private sync() { this.terrain.fine = this.ground.fine.map((f): Fine => ({ pv: f.pv[0], tp: f.tp[0], lk: f.lk?.[0] })); }
  private drop(s: Slot) { const id = s.p.id; this.ground.fine = this.ground.fine.filter(q => q.id !== id); this.sync(); this.terrain.rivers?.set(id); s.bytes = 0; for (let i = 0; i < this.pool.size; i++) void this.pool.run('earth:streams', { id }, { only: i }).catch(() => {}); }
  /** 每帧调用一次。走远后放掉时不重建地块：那时它们已经很远，留着原样，等再次靠近读回来时一起重建 */
  update(pos: ArrayLike<number>, dt: number) {
    for (const s of this.slots) {
      if (s.p.keep || s.state === 'loading') continue; const d = reachOf(s.p, pos);
      if (s.state === 'ready') { s.away = d > FAR ? s.away + dt : 0; if (s.away > REST) { s.state = 'none'; this.drop(s); } }
      else if (s.state === 'failed' && (s.retry -= dt) > 0) continue; else if (d < NEAR) void this.start(s);
    }
  }
  /** 主线程占的内存 */ get bytes() { return this.slots.reduce((n, s) => n + s.bytes, 0); }
  stats() { return Object.fromEntries(this.slots.map(s => [s.p.id, s.state === 'ready' ? `${(s.bytes / 1048576).toFixed(1)} MB` : s.state])); }
}
/** 一块经纬范围和省界相交没有（度） */
export const touches = (p: Province, lon: number, lat: number, dl: number, da: number): boolean => { let x = lon; if (x < p.lon0 - 180) x += 360; else if (x > p.lon1 + 180) x -= 360; return x + dl > p.lon0 && x - dl < p.lon1 && lat + da > p.lat0 && lat - da < p.lat1; };
export const spanOf = (lat: number, ang: number): [number, number] => { const a = ang / D2R; return Math.abs(lat) + a > 89.5 ? [180, a] : [Math.asin(Math.min(1, Math.sin(ang) / Math.cos(lat * D2R))) / D2R, a]; };
