// 城际线路的流式加载：线路切成五百米一小段，按距离分三级；列车和卡车沿线走。镜头离开后释放。
import * as THREE from 'three';
import type { LightGroup, Mount, World } from '../../../contracts/world.ts';
import { hash3 } from '../../shared/noise.ts';
import { llToDir } from '../../shared/geo.ts';
import type { CityMaterial } from '../city/material.ts';
import { lampPoints } from '../rift/lamps.ts';
import { assemble } from '../rift/stream.ts';
import type { Made } from '../rift/tree.ts';
import type { LandJob } from './build.ts';
import { LENGTH, WAGONS, carLights, shuttle, type CarKind } from './cars.ts';
import { links, manned, open, seg, since, type Link, type Local } from './links.ts';
import { LANDS, type Land } from './lands.ts';
import { phase } from './estate.ts';
import { camped } from './oldbridge.ts';
import { at, bits, part, parts, spots, things, type Bit, type Stop } from './plan.ts';

/** 三级各看多远；开着的离地高度；离开多少秒后释放；同时在算几块 */
const FINE = 420, MID = 1700, FAR = 15000, TOP = 24000, REST = 20, FLIGHT = 4, RUN = 5200, /** 车灯照得到多远以内的镜头 */ LIT = 1200;
interface Live extends Bit { /** 从哪一章起有 */ from: number; q: Local; k: number; w: [number, number, number]; lod: number; want: number; /** 这一小段里会按章节变样子的地方，和现在画的是哪个样子 */ stops: Stop[]; look: string; d: number; busy: boolean; /** 换了一片，不要了 */ gone?: boolean; mount?: Mount; geo: (THREE.BufferGeometry | undefined)[]; tris: number; /** 挂在哪，现在抬了多高 */ at?: [number, number, number]; up: number }
/** 远处的地面网格变粗，会高出路面几十厘米把路埋住：离得越远整段抬得越高，最多三十五厘米，画面上不到一个像素 */
const lift = (d: number) => Math.min(.35, Math.max(0, d - 60) * .0015);
/** 一队车：第几条线、起点错开多少、速度、一节一节的种类、车距、靠右多少 */
interface Fleet { l: Link; phase: number; v: number; cars: CarKind[]; off: number[]; len: number; lane: number; bus: Moving[]; /** 列车：这条线上的第几列、一共几列 */ no?: [number, number]; /** 截图时停在这个里程 */ hold?: number }
interface Moving { o: THREE.Group; mount?: Mount; part: number; /** 车灯，走近了才登记 */ light?: LightGroup }
const looks = (t: { l: Link; stops: Stop[] }, ch: number): string => t.stops.map(s => s.kind === 'halt' ? +(ch >= 910 && ch < 912) : s.kind === 'post' ? +(ch >= manned(t.l, s.s)) : s.kind === 'head' || s.kind === 'nest' ? camped(ch) : phase(t.l, s, ch)).join() + (t.l.turn ? '|' + t.l.turn.filter(c => ch >= c).length : '');
export class LandStream {
  private mat?: CityMaterial; private pts?: THREE.ShaderMaterial; private all: Live[] = []; private fleets: Fleet[] = []; private cars = new Map<CarKind, THREE.Group | 'busy'>(); private carGeo: (THREE.BufferGeometry | undefined)[] = []; private flight = 0; private idle = 0; private tick = 0; private gen = 0; private t = 0; private land?: Land; calls = 0; tris = 0; moving = 0;
  constructor(private w: World, /** 和城市共用，不归这里释放 */ private shared: CityMaterial) {}
  private open(land: Land) {
    const g = (globalThis as { dbg?: { land?: LandStream } }).dbg; if (g) g.land = this;
    this.mat = this.shared; this.pts = lampPoints(); this.enter(land);
  }
  /** 换到另一片：两片都有的小段原样留着 */
  private enter(land: Land) {
    const w = this.w, L = links(), old = new Map(this.all.map(t => [`${t.k}:${t.a}`, t])); this.land = land; for (const f of this.fleets) this.park(f); this.fleets = [];
    this.all = bits(land.id).map(b => { const id = `${L.indexOf(b.l)}:${b.a}`, had = old.get(id); if (had) { old.delete(id); return had; } const q = part(b.l, b.c), p = at(q, (b.a + b.b) / 2); return { ...b, q, k: L.indexOf(b.l), w: q.f.toWorld(p.x, p.y, p.z) as [number, number, number], from: since(b.l, (b.a + b.b) / 2), lod: -1, want: -1, stops: things(b.l).stops.filter(s => (s.kind === 'estate' || s.kind === 'halt' || s.kind === 'post' || s.kind === 'head' || s.kind === 'nest') && s.s >= b.a && s.s < b.b), look: '', d: 1e9, busy: false, geo: [], tris: 0, up: 0 }; }); for (const t of old.values()) { t.gone = true; this.drop(t); }
    const train = (id: string, n: number, v: number) => { const l = L.find(e => e.id === id); if (l) for (let i = 0; i < n; i++) { const cars: CarKind[] = ['loco']; if (i % 3 === 2) for (let k = 0; k < 7; k++) cars.push('coach'); else { const N = 11 + Math.floor(hash3(i, 3, l.seed) * 7); for (let k = 0; k < N; k++) cars.push(WAGONS[1 + Math.floor(hash3(k >> 1, i, l.seed) * 4)]); } const off: number[] = []; let d = 0; for (const c of cars) { off.push(d + LENGTH[c] / 2); d += LENGTH[c]; } this.fleets.push({ l, phase: .8 * l.len, v, cars, off, len: d, lane: 0, bus: [], no: [i, n] }); } };
    const convoy = (id: string, gap: number, max: number, v: number) => { const l = L.find(e => e.id === id); if (!l) return; const n = Math.round(2 * l.len / gap); for (let i = 0; i < n; i++) { const cars: CarKind[] = [], off: number[] = [], N = 1 + Math.floor(hash3(i, 5, l.seed) * max); let d = 0; for (let k = 0; k < N; k++) { cars.push(`truck${Math.floor(hash3(k, i, l.seed + 1) * 4)}`); off.push(d + 4); d += 26 + hash3(k, i, l.seed + 2) * 22; } this.fleets.push({ l, phase: (i + hash3(i, 7, l.seed) * .7) * gap, v, /* 同一条路上车速一样，否则后车会从前车身上穿过去 */ cars, off, len: d, lane: 2.3, bus: [] }); } };
    for (const e of land.trains) train(...e); for (const e of land.convoys) convoy(...e);
  }
  update(dt: number) {
    const w = this.w, c = w.camera; this.t += dt; if (c.agl > TOP) { if (!this.mat) return; this.idle += dt; if (this.idle > REST) this.shut(); else this.hide(); return; }
    this.idle = 0; if (this.tick % 32 === 0 || !this.mat) { const land = this.near(); if (land !== this.land && this.mat && land) this.enter(land); if (!this.mat) { if (!land) return; this.open(land); } } const mat = this.mat!; mat.near(c.agl); const s = w.sun, l = Math.hypot(...c.pos) || 1, F = c.forward, V = c.up, R = [F[1] * V[2] - F[2] * V[1], F[2] * V[0] - F[0] * V[2], F[0] * V[1] - F[1] * V[0]], day = Math.max(0, Math.min(1, ((c.pos[0] * s[0] + c.pos[1] * s[1] + c.pos[2] * s[2]) / l + .12) / .34));
    mat.update(day, new THREE.Vector3(R[0] * s[0] + R[1] * s[1] + R[2] * s[2], V[0] * s[0] + V[1] * s[1] + V[2] * s[2], -(F[0] * s[0] + F[1] * s[1] + F[2] * s[2])), w.time);
    if (this.tick++ % 8 === 0) { this.calls = this.tris = 0; for (const t of this.all) { const d = Math.max(0, Math.hypot(t.w[0] - c.pos[0], t.w[1] - c.pos[1], t.w[2] - c.pos[2]) - (t.b - t.a) / 2), k = (n: number, lod: number) => n * (t.lod >= lod ? 1.12 : 1); t.d = d; t.want = w.chapter < t.from ? -1 : d < k(FINE, 3) ? 3 : d < k(MID, 1) ? 1 : t.big && d < k(FAR, 0) ? 0 : -1; if (t.want < 0) { if (t.mount || t.lod >= 0) this.drop(t); continue; } if (t.mount) { const u = t.lod > 1 ? Math.round(lift(d) * 50) / 50 : 0; if (t.at && u !== t.up) { t.up = u; t.mount.move(t.at[0], t.at[1] + u, t.at[2]); } t.mount.visible = mat.ready; this.calls++; this.tris += t.tris; } } }
    while (this.flight < FLIGHT) { let best: Live | undefined; for (const t of this.all) if (t.want >= 0 && t.want !== t.lod && !t.busy && (!best || t.d < best.d)) best = t; if (!best) break; void this.load(best); }
    this.run();
  }
  /** 截图用（dbg.land）：把某条线上的第 n 队车停在离这个经纬度最近的地方，车头再往前 ahead 米 */
  stage(id: string, lon: number, lat: number, ahead = 0, n = 0): string { const f = this.fleets.filter(e => e.l.id === id)[n]; if (!f) return '没有'; const u = llToDir(lon, lat); let best = 0, s0 = 0; for (let s = 0; s < f.l.len; s += 4) { const q = part(f.l, this.partOf(f.l, seg(f.l, s))), p = at(q, s), v = q.f.toWorld(p.x, p.y, p.z), k = (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / Math.hypot(...v); if (k > best) { best = k; s0 = s; } } for (const e of this.fleets) if (e.l === f.l) { e.hold = -1; this.park(e); } f.hold = s0 + ahead; return `${f.cars.join(' ')} 里程 ${s0}`; }
  /** 镜头在哪个省的范围里。哪个都不在就不打开 */
  private near(): Land | undefined { const c = this.w.camera.pos, r = Math.hypot(...c), lat = Math.asin(c[1] / r) * 57.2958, lon = Math.atan2(c[0], c[2]) * 57.2958, inn = (l: Land) => lon > l.box[0] && lon < l.box[1] && lat > l.box[2] && lat < l.box[3]; return this.land && inn(this.land) ? this.land : LANDS.find(inn); }
  private async load(t: Live) {
    const w = this.w, lod = t.want as 0 | 1 | 3, gen = this.gen; t.busy = true; t.look = looks(t, w.chapter); this.flight++;
    try { const g = Float32Array.from(spots(t.q, t.a, t.b, lod), h => w.groundAt(t.q.key, h.x, h.z)), m = await w.jobs.run<Made | undefined>('scenes:land', { k: t.k, c: t.c, a: t.a, b: t.b, lod, g, ch: w.chapter } satisfies LandJob, { priority: lod ? 35 : 25 });
      await new Promise<void>(ok => w.jobs.upload(() => { ok(); if (gen !== this.gen || !this.mat || t.gone) return; this.drop(t); t.lod = lod; if (!m) return; const a = assemble(m, this.mat.get(1, 'solid'), undefined, this.pts!, undefined, this.mat.get(1, 'leaf')); t.mount = w.mount(a.g, t.q.key, m.x, m.y, m.z, { radius: m.r, castShadow: lod > 0, minPx: 2 }); t.mount.visible = this.mat.ready; t.at = [m.x, m.y, m.z]; t.up = 0; t.geo = a.list; t.tris = a.tris; w.prime(...a.list); }, 14));
    } catch (e) { if ((e as Error)?.name !== 'AbortError') console.error('城际线路', t.l.id, t.a, e); t.lod = lod; } finally { t.busy = false; this.flight--; }
  }
  private drop(t: Live) { t.mount?.dispose(); for (const g of t.geo) g?.dispose(); t.mount = undefined; t.geo = []; t.lod = -1; t.tris = 0; }
  /** 车的模型：每种只算一次，几节车共用 */
  private car(kind: CarKind): THREE.Group | undefined {
    const h = this.cars.get(kind); if (h) return h === 'busy' ? undefined : h; this.cars.set(kind, 'busy'); const gen = this.gen, w = this.w;
    void w.jobs.run<Made>('scenes:landcar', { kind, lod: 3 }, { priority: 28 }).then(m => w.jobs.upload(() => { if (gen !== this.gen || !this.mat) return; const a = assemble(m, this.mat.get(1, 'solid'), undefined, this.pts!, undefined); this.carGeo.push(...a.list); w.prime(...a.list); this.cars.set(kind, a.g); }, 13)).catch(e => console.error('车', kind, e)); return;
  }
  private run() {
    const w = this.w, c = w.camera.pos; this.moving = 0; if (!this.mat?.ready) return;
    for (const f of this.fleets) { const l = f.l, end = open(l, w.chapter); const w0 = f.phase + (this.t + 4000) * f.v, r0 = f.hold !== undefined ? [f.hold, 1] : f.no ? shuttle(...f.no, end || 1, w0) ?? [-1, 1] : [w0 % (2 * l.len), 1]; let [s, dir] = r0; if (s > l.len) { s = 2 * l.len - s; dir = -1; } // 到头掉头：回程机车换到另一头
      const show = end > 0 && w.camera.agl < 9000 && s > f.len + 260 && s < end - f.len - 260, i = seg(l, s); let up = 0; if (show) { const c0 = this.partOf(l, i), q = part(l, c0), p = at(q, s), v = q.f.toWorld(p.x, p.y, p.z); up = lift(Math.hypot(v[0] - c[0], v[1] - c[1], v[2] - c[2])); if (Math.hypot(v[0] - c[0], v[1] - c[1], v[2] - c[2]) > RUN + f.len) { this.park(f); continue; } } else { this.park(f); continue; }
      f.cars.forEach((kind, n) => { const src = this.car(kind); if (!src) return; const S = s - dir * f.off[n], b = f.bus[n] ??= { o: new THREE.Group().add(src.clone()), part: -1 }, pi = this.partOf(l, seg(l, S)), q = part(l, pi), p = at(q, S), a = at(q, S + 6), e = at(q, S - 6), r = l.kind === 'rail', x = p.x - p.tz * f.lane * dir, z = p.z + p.tx * f.lane * dir, y = p.y + (r ? .67 : .08) + up;
        const body = b.o.children[0]; body.rotation.order = 'YZX'; const hx = (a.x - e.x) * dir, hz = (a.z - e.z) * dir; body.rotation.set(0, Math.atan2(-hz, hx), Math.atan2((a.y - e.y) * dir, Math.hypot(hx, hz)));
        if (b.part !== pi || !b.mount) { b.mount?.dispose(); b.mount = w.mount(b.o, q.key, x, y, z, { radius: 13, castShadow: true, minPx: 2 }); b.part = pi; b.light?.dispose(); b.light = undefined; } else b.mount.move(x, y, z); this.moving++;
        const lit = w.night > .01 && Math.hypot(...q.f.toWorld(x, y, z).map((v, i) => v - c[i])) < LIT; if (!lit) { if (b.light) b.light.on = false; return; } if (!b.light) { const set = carLights(kind); if (!set) return; b.light = w.lights(set, q.key, x, y, z); } b.light.move(x, y, z, body.rotation.y); b.light.on = true; }); }
  }
  private partOf(l: Link, i: number): number { const P = parts(l); let a = 0, b = P.length - 1; while (a < b) { const m = a + b + 1 >> 1; if (P[m][0] <= i) a = m; else b = m - 1; } return a; }
  private park(f: Fleet) { for (const b of f.bus) { b?.mount?.dispose(); b?.light?.dispose(); } f.bus.length = 0; /* 车厢模型没加载完时数组里有空位 */ }
  private hide() { for (const t of this.all) if (t.mount) t.mount.visible = false; for (const f of this.fleets) this.park(f); }
  setChapter(ch: number) { for (const t of this.all) if (t.lod >= 0 && (ch < t.from || (t.stops.length || t.l.turn) && t.look !== looks(t, ch))) this.drop(t); }
  trim(level: number) { if (level) this.shut(); }
  private shut() { this.gen++; for (const t of this.all) this.drop(t); for (const f of this.fleets) this.park(f); this.all = []; this.fleets = []; for (const g of this.carGeo) g?.dispose(); this.carGeo = []; this.cars.clear(); this.pts?.dispose(); this.mat = undefined; this.pts = undefined; this.land = undefined; }
  stats(): Record<string, number> { return this.mat ? { 城际小段: this.calls, 城际三角: Math.round(this.tris), 城际车辆: this.moving } : {}; }
  dispose() { this.shut(); }
}
