// 城际线路对地面的改动（路堤、路堑、洞口、路肩、边沟）和远处的路面贴图。纯函数，主线程和 Worker 都会执行。
// 桥和隧道段不动地面：桥墩、桥面、洞门是实体，在 build.ts。
import type { GroundOverlay, TerrainPatch } from '../../../contracts/world.ts';
import { clamp, smooth } from '../../shared/noise.ts';
import type { GroundX } from '../../shared/terrain.ts';
import { C as MC, mx } from '../city/pal.ts';
import type { RGB } from '../city/city.ts';
import { hanPatch } from './han.ts';
import { MED, buried, links, nz, type Link, type Local } from './links.ts';
import { HALF, apron, gate, huts, part, parts, things } from './plan.ts';

/** Surf 的编号。contracts 里是 const enum，这里直接写数 */
const DRY = 2, DIRT = 5, GRAVEL = 8, ROCK = 9, ASPHALT = 12, CONCRETE = 13;
/** 边坡最远放多宽；有服务区、村落的地方再多出平台的宽度；网格边长 */ const REACH = 66, WIDE = 92, CELL = 160;
interface Hit { d: number; /** 黄土区 */ loess: number; /** 沿线超出端点的距离 */ over: number; /** 1 端点外是隧道 */ cap: number; y: number; s: number; u: number }
const H: Hit = { d: 0, loess: 0, over: 0, cap: 0, y: 0, s: 0, u: 0 };
const key = (i: number, j: number) => (i + 2048) * 4096 + j + 2048;
/** 每段线路一份：贴地的小段按格登记，用到时才建 */
class Bed {
  private grid?: Map<number, number[]>; readonly stops; constructor(readonly q: Local) { const { l, i0, x } = q, a = l.s[i0] - 200, b = l.s[i0 + x.length - 1] + 200; this.stops = things(l).stops.filter(t => t.s > a && t.s < b); }
  private build() { const g = this.grid = new Map<number, number[]>(), { l, i0, x, z } = this.q; for (let i = 0; i + 1 < x.length; i++) { if (l.t[i0 + i] || l.t[i0 + i + 1]) continue; const s0 = l.s[i0 + i], s1 = l.s[i0 + i + 1], R = REACH + (this.stops.some(t => s1 > t.s - HALF[t.kind] - 70 && s0 < t.s + HALF[t.kind] + 70) ? WIDE : 0), a = Math.floor((Math.min(x[i], x[i + 1]) - R) / CELL), b = Math.floor((Math.max(x[i], x[i + 1]) + R) / CELL), c = Math.floor((Math.min(z[i], z[i + 1]) - R) / CELL), d = Math.floor((Math.max(z[i], z[i + 1]) + R) / CELL); for (let u = a; u <= b; u++) for (let v = c; v <= d; v++) { const k = key(u, v), e = g.get(k); if (e) e.push(i); else g.set(k, [i]); } } return g; }
  /** 离 (px, pz) 最近的贴地小段 */
  hit(px: number, pz: number): Hit | undefined {
    const c = (this.grid ?? this.build()).get(key(Math.floor(px / CELL), Math.floor(pz / CELL))); if (!c) return; const { l, i0, x, z } = this.q; let m = (this.stops.length ? REACH + WIDE : REACH) ** 2, best = -1, bu = 0, bo = 0;
    for (const i of c) { const dx = x[i + 1] - x[i], dz = z[i + 1] - z[i], L2 = dx * dx + dz * dz || 1, r = ((px - x[i]) * dx + (pz - z[i]) * dz) / L2, u = r < 0 ? 0 : r > 1 ? 1 : r, ex = px - x[i] - dx * u, ez = pz - z[i] - dz * u, d = ex * ex + ez * ez; if (d < m) { m = d; best = i; bu = u; bo = (r < 0 ? -r : r > 1 ? r - 1 : 0) * Math.sqrt(L2); } }
    if (best < 0) return; const k = i0 + best, dx = x[best + 1] - x[best], dz = z[best + 1] - z[best], L = Math.hypot(dx, dz) || 1; H.u = ((pz - z[best]) * dx - (px - x[best]) * dz) / L; H.y = l.y[k] + (l.y[k + 1] - l.y[k]) * bu; H.s = l.s[k] + L * bu; H.over = 0; H.cap = 0; H.d = Math.sqrt(m); H.loess = smooth(34.3, 35.1, l.lat[k]);
    if (bo > 0) { const e = bu ? k + 2 : k - 1; if (e < 0 || e >= l.n || l.t[e]) { H.over = bo; H.cap = e >= 0 && e < l.n && l.t[e] === 2 ? 1 : 0; } } return H;
  }
}
const soilAt = (x: number, z: number) => nz(x / 47, z / 47, 61);
/** 路面半宽。隔离带、路肩都算在里面 */
const shoulder = (l: Link) => l.kind === 'rail' ? 1.2 : l.kind === 'exp' ? 1.6 : 1;
function apply(b: Bed, x: number, z: number, g: GroundX) {
  const l = b.q.l, det = g.detail ?? 4, hw = l.hw, k = 1 - smooth(hw * 2, hw * 4.5, det); if (det > 100) return; const q = b.hit(x, z); if (!q) return;
  // 线路两侧的净空：通车的线两边十几米不留树。格子比走廊宽时按占的比例减，远处林子里仍看得出一条线
  if (!q.over) { const c = hw + (l.ruin < .25 ? l.kind === 'rail' ? 11 : 8 : 3) + 3 * soilAt(x, z), r = Math.max(det * .5, 1.5), w = clamp((Math.min(q.u + r, c) - Math.max(q.u - r, -c)) / (2 * r)); g.veg *= 1 - w * (l.ruin < .25 ? .88 : .5 * (1 - k)); }
  if (k <= 0) return;
  // 横向按路堑或路堤放坡
  const lat = Math.abs(q.u), ap = b.stops.length && !q.over ? apron(l, q.s, q.u) : 0, e = Math.max(0, (q.cap ? lat : q.d) - hw - shoulder(l) - ap); if (e > REACH) return; const h = g.h, y = q.y, soil = soilAt(x, z);
  // 深路堑每十米留一级两米宽的台阶
  const st = e * (1 + .2 * soil), f = st / 12, bench = Math.floor(f) * 10 + Math.min(1, (f - Math.floor(f)) * 1.2) * 10, hi = y + bench + e * e * .012, lo = q.cap ? h : y - e * (.58 + .12 * soil) - e * e * .018; let t = h > hi ? hi : h < lo ? lo : h;
  if (q.cap) { // 洞门后面：盒子里压到轨面，盒子外面按端坡收上去
    const w = gate(l), inn = lat < w.W - .4, top = !inn ? hi + q.over * 1.3 : q.over > w.deep - 1.2 ? y + 8 + (q.over - w.deep + 1.2) * 6 : lat < w.free ? y : y + 8 * (lat - w.free) / (w.W - .4 - w.free); t = Math.min(h, top); if (lat < w.W + 1 && q.over < w.deep + 1) g.veg *= 1 - k; }
  // 路堑的边沟
  if (h > y + .8 && e > 0 && e < 2.6 && !q.over) t -= .45 * smooth(0, .7, e) * (1 - smooth(1.6, 2.6, e));
  const moved = Math.abs(t - h); g.h = h + (t - h) * k; if (g.water > -1e8 && g.h > g.water + .3) g.water = -Infinity;
  if (lat < hw + shoulder(l) && !q.over) { // 路面和路肩。路肩外沿权重收到零，类型换号的地方才没有锯齿
    const edge = smooth(hw - .4, hw + .6, lat), out = 1 - smooth(hw + shoulder(l) * .35, hw + shoulder(l) - .15, lat), bu = buried(l, q.s, q.u); g.ridge = 0; if (l.kind === 'rail') { g.surf = GRAVEL; g.surfW = k * (1 - edge * .55) * out; g.veg *= 1 - k * (.96 - edge * .4); return; }
    const w = Math.max(edge * .8, bu); if (w < .5) { g.surf = ASPHALT; g.surfW = k * (1 - bu * .9); } else { g.surf = bu > .5 ? DIRT : GRAVEL; g.surfW = k * (.75 - bu * .5) * out; } g.veg *= 1 - k * (1 - Math.max(bu * .75, edge * .35)); return;
  }
  if (ap && e <= 0) { // 服务区的铺装：两百年下来大半被土和草盖住，只剩一片片露着
    const c = nz(x / 23, z / 23, 62) * .8 + .32 * nz(x / 6, z / 6, 63) + .22 * smooth(ap * .45, ap, lat - hw), w = 1 - smooth(.42, .72, c); g.ridge = 0; g.surf = w > .02 ? CONCRETE : DIRT; g.surfW = k * (w > .02 ? w * .36 : .12 * smooth(.72, .8, c)); g.veg *= 1 - k * (1 - smooth(.46, .74, c)) * .97; return; }
  if (moved > .35) { const c = clamp(moved / 3) * k * smooth(0, 2.4, e), up = h > t, hd = up && q.loess < .5 ? Math.min((moved - 1.6) / 1.6, (soil - .36) * 9) : -1, hard = hd > 0; g.surf = hard ? ROCK : up ? DIRT : DRY; const old = smooth(.25, .5, l.ruin); /* 荒废两百年的边坡早就长满了，只有石壁还露着 */ g.surfW = Math.max(hd > -1 ? 0 : g.surfW, c * (hard ? .85 * smooth(0, 1, hd) : (up ? .5 * smooth(0, .8, -hd) : .3) * (1 - old * .75))); if (hard) g.ridge = .35 * c; g.veg *= 1 - c * (hard ? .8 : (up ? .55 : .3) * (1 - old)); }
  // 村落：房基上不长树，院子里踩实的土
  for (const s of b.stops) if (s.kind === 'village' && Math.abs(q.s - s.s) < 130) for (const o of huts(l, s)) { const a = Math.max(Math.abs(q.s - o.s) - Math.max(o.w, o.turn > 1 ? o.d : 0), Math.abs(q.u - o.u) - Math.max(o.d, o.turn > 1 ? o.w : 0)); if (a > 7) continue; const w = 1 - smooth(1, 7, a); g.veg *= a < 1.6 ? o.keep > .5 ? 0 : .45 : 1 - .4 * w; if (g.surfW < w * .4) { g.surf = DIRT; g.surfW = w * .4; } }
}
const beds = links().filter(l => l.kind !== 'power').flatMap(l => parts(l).map((_, i) => ({ id: `land:${l.id}:${i}`, l, b: new Bed(part(l, i)) })));
const at = (l: Link) => l.from > 0 ? [l.from] : undefined, grow = (b: Local['box'], m: number): Local['box'] => [b[0] - m, b[1] - m, b[2] + m, b[3] + m];
export const patches: TerrainPatch[] = [hanPatch, ...beds.map(({ id, l, b }): TerrainPatch => ({ id, siteKey: b.q.key, bounds: grow(b.q.box, REACH + (b.stops.length ? WIDE : 0)), order: 25, changesAt: at(l), apply(x, z, ch, g) { if (ch >= l.from) apply(b, x, z, g); } }))];

// ───────── 贴图 ─────────
type G = OffscreenCanvasRenderingContext2D; const css = (c: RGB, a = 1) => `rgba(${c.map(v => Math.round(clamp(v) * 255)).join()},${a})`;
const TAR = mx(MC.asphalt, MC.concrete, .3), OLD = mx(mx(MC.asphalt, MC.concrete, .5), MC.soil, .22), BALLAST = mx(MC.asphalt, MC.sand, .42, 1.02), SHOULDER = mx(MC.soil, MC.sand, .45, .95), PAINT = mx(MC.ceramic, MC.concrete, .35), STEEL = mx(MC.rust, MC.concrete, .45);
function draw(q: Local, g: G, v: { minX: number; minZ: number; maxX: number; maxZ: number; pxPerM: number }) {
  const { l, i0, x, z } = q, px = v.pxPerM, hw = l.hw, M = hw + 4 + 1 / px, far = px < .03, n = x.length, on = (i: number) => Math.max(x[i], x[i + 1]) > v.minX - M && Math.min(x[i], x[i + 1]) < v.maxX + M && Math.max(z[i], z[i + 1]) > v.minZ - M && Math.min(z[i], z[i + 1]) < v.maxZ + M, skip = (i: number) => { const a = l.t[i0 + i], b = l.t[i0 + i + 1]; return a === 2 || b === 2 || !far && (a || b); };
  g.lineJoin = 'round'; g.lineCap = far ? 'round' : 'butt';
  // 远处太细的线按覆盖率变淡，不加粗成一条绳子
  const wide = Math.max(2 * hw, .9 / px), a0 = Math.min(1, .3 + 2 * hw / wide * .7), base = l.kind === 'rail' ? BALLAST : l.ruin > .25 ? OLD : TAR;
  const run = (w: number, c: string, dash?: number[], off = 0) => { g.strokeStyle = c; g.lineWidth = w; g.setLineDash(dash ?? []); let open = false; g.beginPath(); for (let i = 0; i + 1 < n; i++) { if (!on(i) || skip(i)) { open = false; continue; } const dx = x[i + 1] - x[i], dz = z[i + 1] - z[i], L = Math.hypot(dx, dz) || 1, ox = -dz / L * off, oz = dx / L * off; if (!open) { g.moveTo(x[i] + ox, z[i] + oz); if (dash) g.lineDashOffset = l.s[i0 + i]; open = true; } g.lineTo(x[i + 1] + ox, z[i + 1] + oz); } g.stroke(); g.setLineDash([]); };
  if (l.ruin < .25 || px < .05) { if (px > .05) run(2 * (hw + 1.4), css(SHOULDER, .55)); run(wide, css(base, a0 * (1 - l.ruin * .35))); if (px < .05) return; }
  else { // 破损的路：一小块一小块画，被土盖住的地方透出下面的地面
    const step = Math.max(3, 1.6 / px), cols = l.kind === 'exp' ? 6 : 3; for (let i = 0; i + 1 < n; i++) { if (!on(i) || skip(i)) continue; const dx = x[i + 1] - x[i], dz = z[i + 1] - z[i], L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, m = Math.max(1, Math.round(L / step)); for (let k = 0; k < m; k++) for (let c = 0; c < cols; c++) { const s = (k + .5) / m * L, u = ((c + .5) / cols * 2 - 1) * hw; if (l.kind === 'exp' && Math.abs(u) < MED * .5) continue; const a = 1 - buried(l, l.s[i0 + i] + s, u); if (a < .06) continue; const px0 = x[i] + ux * s - uz * u, pz0 = z[i] + uz * s + ux * u, A = L / m / 2 + .15, B = hw / cols + .1; if (px0 < v.minX - 9 || px0 > v.maxX + 9 || pz0 < v.minZ - 9 || pz0 > v.maxZ + 9) continue; g.fillStyle = css(mx(base, SHOULDER, nz(s / 8 + l.s[i0 + i] / 8, u / 5, 71) * .4), a * .92); g.beginPath(); g.moveTo(px0 - ux * A + uz * B, pz0 - uz * A - ux * B); g.lineTo(px0 + ux * A + uz * B, pz0 + uz * A - ux * B); g.lineTo(px0 + ux * A - uz * B, pz0 + uz * A + ux * B); g.lineTo(px0 - ux * A - uz * B, pz0 - uz * A + ux * B); g.fill(); } }
    if (l.kind === 'exp') run(MED * 2, css(SHOULDER, .7)); return; }
  if (l.kind === 'rail') { if (px > .25) { run(2.5, css(mx(MC.soil, MC.graphite, .3, .95)), [.26, .36]); for (const d of [-.72, .72]) run(.12, css(STEEL), undefined, d); } }
  else if (px > .22) { run(.15, css(PAINT, .5), [4, 6]); for (const d of [-1, 1]) run(.13, css(PAINT, .45), undefined, d * (hw - .5)); }
}
export const overlays: GroundOverlay[] = beds.map(({ id, l, b }) => ({ id, siteKey: b.q.key, bounds: grow(b.q.box, 40), order: 15, changesAt: at(l), draw(ctx, v) { if (v.chapter >= l.from && v.pxPerM > .0016) draw(b.q, ctx, v); } }));
