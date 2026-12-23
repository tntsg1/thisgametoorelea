// 坐标：全程只有一套世界坐标（米，地心为原点，双精度）。主线程和 Worker 共用，纯函数，不依赖 Three.js。
// 约定与 reference/anchors.json 一致：lon/lat 度；局部 X 向东、Y 向上、Z 向南，单位米。
import registry from '../../reference/anchors.json';
import moved from '../../world/sites.json'; // 由 world/layout.py 生成：挪到新位置的坐标系，以及没有旧锚点的地点

export const R = 6_371_000;
export const D2R = Math.PI / 180;
export type V3 = [number, number, number];

/** 经纬度 → 地心方向（Three.js 右手系：Y 轴过北极） */
export function llToDir(lon: number, lat: number, out: V3 = [0, 0, 0]): V3 {
  const a = lat * D2R, o = lon * D2R, c = Math.cos(a);
  out[0] = c * Math.sin(o); out[1] = Math.sin(a); out[2] = c * Math.cos(o); return out;
}
export function dirToLL(d: ArrayLike<number>): { lon: number; lat: number } {
  const l = Math.hypot(d[0], d[1], d[2]) || 1;
  return { lon: Math.atan2(d[0], d[2]) / D2R, lat: Math.asin(Math.max(-1, Math.min(1, d[1] / l))) / D2R };
}
export function llToWorld(lon: number, lat: number, h = 0, out: V3 = [0, 0, 0]): V3 { llToDir(lon, lat, out); const k = R + h; out[0] *= k; out[1] *= k; out[2] *= k; return out; }

/**
 * 场景坐标系。平面坐标 (x, z) 沿地心方向投到球面上，所以 50 公里外的街区也贴着地面，
 * 不会像一块平板那样翘起来；(x, z) 对应的经纬度和旧版锚点矩阵给出的方向完全相同。
 */
export class SiteFrame {
  readonly key: string; readonly lon: number; readonly lat: number;
  readonly E: V3; readonly U: V3; readonly S: V3;
  constructor(key: string, lon: number, lat: number, m?: ArrayLike<number>) {
    this.key = key; this.lon = lon; this.lat = lat;
    if (m) { this.E = [m[0] * 1e3, m[1] * 1e3, m[2] * 1e3]; this.U = [m[4] * 1e3, m[5] * 1e3, m[6] * 1e3]; this.S = [m[8] * 1e3, m[9] * 1e3, m[10] * 1e3]; }
    else { const u = llToDir(lon, lat), c = Math.hypot(u[2], u[0]) || 1; this.U = u; this.E = [u[2] / c, 0, -u[0] / c]; const n: V3 = [-u[1] * u[0] / c, c, -u[1] * u[2] / c]; this.S = [-n[0], -n[1], -n[2]]; }
  }
  /** (x, z) 处的地心方向（单位向量） */
  dir(x: number, z: number, out: V3 = [0, 0, 0]): V3 {
    const { E, U, S } = this;
    for (let i = 0; i < 3; i++) out[i] = U[i] * R + E[i] * x + S[i] * z;
    const l = Math.hypot(out[0], out[1], out[2]); out[0] /= l; out[1] /= l; out[2] /= l; return out;
  }
  toWorld(x: number, y: number, z: number, out: V3 = [0, 0, 0]): V3 { this.dir(x, z, out); const k = R + y; out[0] *= k; out[1] *= k; out[2] *= k; return out; }
  /** 世界坐标 → [x, y(海拔), z]。背面半球返回 NaN。 */
  toLocal(w: ArrayLike<number>, out: V3 = [0, 0, 0]): V3 {
    const { E, U, S } = this, up = w[0] * U[0] + w[1] * U[1] + w[2] * U[2];
    if (up <= 0) { out[0] = out[1] = out[2] = NaN; return out; }
    const k = R / up; out[0] = (w[0] * E[0] + w[1] * E[1] + w[2] * E[2]) * k; out[2] = (w[0] * S[0] + w[1] * S[1] + w[2] * S[2]) * k;
    out[1] = Math.hypot(w[0], w[1], w[2]) - R; return out;
  }
  toLL(x: number, z: number) { return dirToLL(this.dir(x, z)); }
  fromLL(lon: number, lat: number): [number, number] { const p = this.toLocal(llToWorld(lon, lat)); return [p[0], p[2]]; }
  /** (x, z) 处的切平面基底：列向量依次为东、上、南（列主序 3x3），用来摆放以该点为原点的区块。 */
  basis(x: number, z: number): number[] {
    const u = this.dir(x, z), E = this.E, d = E[0] * u[0] + E[1] * u[1] + E[2] * u[2];
    let e: V3 = [E[0] - d * u[0], E[1] - d * u[1], E[2] - d * u[2]]; const l = Math.hypot(...e); e = [e[0] / l, e[1] / l, e[2] / l];
    const s: V3 = [e[1] * u[2] - e[2] * u[1], e[2] * u[0] - e[0] * u[2], e[0] * u[1] - e[1] * u[0]];
    return [...e, ...u, ...s];
  }
}

type Reg = { sites: Record<string, { origin: string; lonLat: number[]; localToWorld: number[] }>; anchors: Record<string, [number, string, number, number][]> };
export const REG = registry as unknown as Reg;
export const MOVED = moved as unknown as { sites: Record<string, number[]>; places: Record<string, number[]> };
const frames = new Map<string, SiteFrame>();
/** 取场景坐标系。键见 reference/anchors.json，例如 'qingquan:'。没登记的地点用 'll:经度,纬度' 临时建一个。 */
export function site(key: string): SiteFrame {
  let f = frames.get(key); if (f) return f;
  if (key.startsWith('turn:')) { // 'turn:场地|x|z|弧度'：以某个场地里的一点为原点、转过一个角度的坐标系，给斜着走的隧道剖面用
    const [k, x, z, a] = key.slice(5).split('|'), g = site(k), b = g.basis(+x, +z), c = Math.cos(+a) / 1e3, s = Math.sin(+a) / 1e3, { lon, lat } = g.toLL(+x, +z), q = [0, 1, 2]; f = new SiteFrame(key, lon, lat, [...q.map(i => b[i] * c + b[6 + i] * s), 0, ...q.map(i => b[3 + i] / 1e3), 0, ...q.map(i => b[6 + i] * c - b[i] * s), 0]);
  } else if (key.startsWith('ll:')) { const [lon, lat] = key.slice(3).split(',').map(Number); f = new SiteFrame(key, lon, lat); }
  else {
    const s = REG.sites[key], m = MOVED.sites[key]; if (!s) throw new Error('未登记的场景坐标系 ' + key);
    f = m ? new SiteFrame(key, m[0], m[1]) : new SiteFrame(key, s.lonLat[0], s.lonLat[1], s.localToWorld);
  }
  frames.set(key, f); return f;
}
/** 地点在某一章的位置：取最后一条起始章不晚于 chapter 的锚点。 */
export function anchorAt(id: string, chapter: number): { site: SiteFrame; x: number; z: number } | undefined {
  const row = REG.anchors[id]?.filter(r => r[0] <= chapter).at(-1); if (row) return { site: site(row[1]), x: row[2], z: row[3] };
  const p = MOVED.places[id]; return p && { site: site('ll:' + p.join(',')), x: 0, z: 0 };
}
