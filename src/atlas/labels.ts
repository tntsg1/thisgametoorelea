// 地名标注：单独一层 2D 画布，镜头移动时引擎降低渲染分辨率也不会糊字。
// 每帧只做投影和贴图；避让每 6 帧一次，地面高度和遮挡射线每帧各查一两个。
import { dive } from '../shared/abyss.ts';
import type { World } from '../../contracts/world.ts';
import { R, dirToLL, llToDir, type V3 } from '../shared/geo.ts';
import { PLACES, existsAt, nameIn, ownerOf, primary, unsaid, type Place } from './data.ts';
import { UI } from '../shared/style.ts';
import { Lines } from './lines.ts';
import type { Traffic } from './traffic.ts';
import { spot, type Spot } from './places.ts';
import { track } from '../space/path.ts';

export interface Item {
  id: string; text: string; kind: string; pri: number; /** 最远、最近显示距离（米） */ far: number; near: number; lift: number;
  spot: Spot; w: V3; up: V3; ground: number; /** 地面换过高程，等着重取 */ old?: boolean; a: number; want: number; blocked: boolean; checked: number; x: number; y: number; gx: number; gy: number; d: number; slot: number; vis: boolean; sp?: Sprite; /** 当前归属的势力，决定旗标 */ own?: string; /** 天上的东西：每帧问它在哪 */ sky?: () => V3;
}
interface Sprite { c: HTMLCanvasElement; x: number; y: number; w: number; h: number; /** 文字宽（CSS 像素） */ tw: number; th: number }
const FAR: Record<string, number> = { city: 2.5e6, town: 3.5e5, vault: 2.6e5, district: 6e4, facility: 6e4, region: 5e5, station: 2.2e4, rail: 6e4, road: 2.4e4, building: 1.1e4, water: 5e5, mountain: 5e5, ship: 3e5, other: 4e4 };
const NEAR: Record<string, number> = { city: 1800, region: 9000, water: 2500, mountain: 5000, district: 500 };
const TIER: Record<string, number> = { city: 5, region: 4, water: 3.4, mountain: 3.4, vault: 3.2, town: 3, district: 2.6, facility: 2, ship: 2, rail: 1.6, station: 1.5, road: 1.4, building: 1.2, other: 1 };
const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;

export class Labels {
  readonly canvas = document.createElement('canvas'); private g = this.canvas.getContext('2d')!; private page?: { c: HTMLCanvasElement; g: CanvasRenderingContext2D; x: number; y: number; h: number };
  readonly lines = new Lines(); traffic?: Traffic; items: Item[] = []; show = true; mute = 0; selected?: string; hover?: string; hidden = (_id: string) => false;
  private frame = 0; private cur = 0; private occ = 0; private dpr = 1; private key = ''; private order: Item[] = []; private ch = NaN; readonly ms: number[] = []; drawn = 0; private rects: number[] = []; private dirty = true; private pend = false;
  constructor() { this.canvas.className = 'atlas-labels'; this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'; }
  /** 换章节时重建名单，已有条目的透明度保留 */
  rebuild(w: World, ch = w.chapter, extra: Place[] = []) {
    const old = new Map(this.items.map(i => [i.id, i])); this.ch = ch; this.items = [];
    for (const p of [...PLACES, ...extra]) {
      if (p.same || p.kind === 'virtual' || p.kind === 'planet' || /^v404_/.test(p.id) || !existsAt(p, ch) || unsaid(p, ch)) continue; const s = spot(p.id, ch); if (!s || s.how === 'parent') continue;
      const k = clamp(.4 + Math.sqrt(p.n) / 6, .4, 3), o = old.get(p.id), same = o && o.spot.site === s.site && o.spot.x === s.x && o.spot.z === s.z, d = s.site.dir(s.x, s.z);
      this.items.push({ id: p.id, text: label(nameIn(p, ch)), kind: p.kind, pri: (TIER[p.kind] ?? 1) * 100 + Math.min(99, Math.sqrt(p.n) * 6), far: p.kind === 'city' && p.n > 90 ? 2.6e7 : (FAR[p.kind] ?? 3e4) * k, near: Math.max(NEAR[p.kind] ?? 0, p.kind === 'region' ? (p.size ?? 0) * .2 : 0), lift: p.kind === 'city' ? 90 : p.kind === 'building' ? 24 : p.kind === 'water' || p.kind === 'road' ? 2 : 14,
        spot: s, w: same ? o.w : [d[0] * R, d[1] * R, d[2] * R], up: d, ground: same ? o.ground : NaN, a: o?.a ?? 0, want: 0, blocked: false, checked: 0, x: 0, y: 0, gx: 0, gy: 0, d: 0, slot: o?.slot ?? 0, vis: false, own: plated(p.kind) ? ownerOf(p.id, ch) : undefined, sp: undefined }); const it = this.items[this.items.length - 1]; if (o && o.own === it.own) it.sp = o.sp;
    }
    for (const [id, far] of SKY) { const b = w.skyBody(id), p = b && PLACES.find(q => q.id === id), o = old.get(id); if (!b || !p) continue; const s = spot('xin_taikongdianti', ch); if (!s) continue; const v = b.at(), l = Math.hypot(...v); this.items.push({ id, text: label(p.name), kind: p.kind, pri: 430, far, near: b.radius * 5, lift: 0, spot: s, w: [...v], up: [v[0] / l, v[1] / l, v[2] / l], ground: 0, a: o?.a ?? 0, want: 0, blocked: false, checked: 0, x: 0, y: 0, gx: 0, gy: 0, d: 0, slot: o?.slot ?? 0, vis: false, sp: o?.sp, sky: b.at }); }
    this.items.sort((a, b) => b.pri - a.pri); this.dirty = true;
  }
  private sprite(it: Item): Sprite {
    const D = this.dpr, big = it.pri >= 560, plate = plated(it.kind), size = big ? 17 : it.kind === 'city' ? 15 : 13, font = `${it.kind === 'water' ? 'italic ' : ''}${big ? 600 : plate ? 500 : 400} ${size * D}px "Noto Sans SC","Microsoft YaHei UI","PingFang SC",sans-serif`;
    let p = this.page; if (!p) { const c = document.createElement('canvas'); c.width = c.height = 2048; p = this.page = { c, g: c.getContext('2d')!, x: 0, y: 0, h: 0 }; }
    p.g.font = font; const h = Math.ceil(size * D * 1.7), pad = 5 * D, w = Math.ceil(p.g.measureText(it.text).width + pad * 2); if (p.x + w + 2 > 2048) { p.x = 0; p.y += p.h + 2; p.h = 0; } if (p.y + h + 2 > 2048) { this.page = undefined; return this.sprite(it); }
    const g = p.g, x = p.x, y = p.y; p.x += w + 2; p.h = Math.max(p.h, h); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.font = font; g.textBaseline = 'middle'; g.lineJoin = 'round';
    // 没有底牌：文字直接压在画面上，用一圈很淡的暗影保证在雪地和沙漠上也读得清
    g.shadowColor = 'rgba(8,9,10,.85)'; g.shadowBlur = 5 * D; g.lineWidth = 2.2 * D; g.strokeStyle = 'rgba(8,9,10,.42)'; g.strokeText(it.text, x + pad, y + h / 2); g.shadowBlur = 0;
    g.globalAlpha = it.kind === 'water' ? .82 : 1; g.fillStyle = UI.text; g.fillText(it.text, x + pad, y + h / 2); g.restore();
    return { c: p.c, x, y, w, h, tw: w / D, th: h / D };
  }
  /** 这一带的地面换了精细高程，标注重新落地 */
  settle(b: { lon0: number; lon1: number; lat0: number; lat1: number }) { for (const i of this.items) { const { lon, lat } = dirToLL(i.up as V3); if (lon > b.lon0 && lon < b.lon1 && lat > b.lat0 && lat < b.lat1) i.old = true; } this.lines.again(); }
  private place(w: World, it: Item) { it.old = false; const s = it.spot, g = w.groundAt(s.site.key, s.x, s.z); it.ground = dive(it.up) > 0 ? g : Math.max(0, g); /* 珊瑚城一带镜头能下水，标注落在海床上 */ s.site.toWorld(s.x, it.ground, s.z, it.w); }
  /** 从镜头到标注取 9 个点，看是否钻进地面 */
  private occluded(w: World, it: Item) {
    const o = w.camera.pos, s = it.spot.site, p: V3 = [0, 0, 0], q: V3 = [0, 0, 0], h = it.lift + 6; for (let k = 1; k <= 9; k++) { const t = k / 9.6; for (let i = 0; i < 3; i++) p[i] = o[i] + (it.w[i] + it.up[i] * h - o[i]) * t; s.toLocal(p, q); if (q[1] > 9000 || Number.isNaN(q[0])) continue; if (w.groundAt(s.key, q[0], q[2]) > q[1] + 4) return true; } return false;
  }
  update(w: World, dt: number) {
    const t0 = performance.now(), C = w.camera, D = Math.min(2, window.devicePixelRatio || 1), W = C.viewW, H = C.viewH; this.frame++;
    if (D !== this.dpr) { this.dpr = D; this.page = undefined; for (const i of this.items) i.sp = undefined; }
    if (this.canvas.width !== Math.round(W * D) || this.canvas.height !== Math.round(H * D)) { this.canvas.width = Math.round(W * D); this.canvas.height = Math.round(H * D); this.dirty = true; }
    const L = this.items, n = L.length, P = C.pos, F = C.forward, U = C.up, Xx = F[1] * U[2] - F[2] * U[1], Xy = F[2] * U[0] - F[0] * U[2], Xz = F[0] * U[1] - F[1] * U[0], f = H / 2 / Math.tan(C.fovY / 2), rr = (R - 300) ** 2, pp = P[0] * P[0] + P[1] * P[1] + P[2] * P[2] - rr;
    // 补地面高度：优先补正在显示的
    for (let k = 0, b = 0; k < 40 && b < 2 && n; k++) { this.cur = (this.cur + 1) % n; const i = L[this.cur]; if (!i.sky && (i.old || Number.isNaN(i.ground)) && i.d < i.far * 1.5) { this.place(w, i); b++; this.dirty = true; } }
    if (this.lines.update(w, this.show ? this.selected : undefined)) this.dirty = true;
    const l = Math.hypot(P[0], P[1], P[2]), sunk = l < R && dive([P[0] / l, P[1] / l, P[2] / l]) > 0; // 镜头在水下时只标水下的地方
    const layout = this.dirty || this.frame % 6 === 0; if (layout) this.order.length = 0;
    for (let k = 0; k < n; k++) {
      const i = L[k]; if (i.sky) i.w = i.sky(); const x = i.w[0] - P[0], y = i.w[1] - P[1], z = i.w[2] - P[2], z2 = x * F[0] + y * F[1] + z * F[2], d = i.d = Math.sqrt(x * x + y * y + z * z); i.vis = false;
      const sel = i.id === this.selected; if (z2 <= 0 || (!sel && (d > i.far || d < i.near || sunk && (d > 2.5e4 || dive(i.up) <= 0)))) continue;
      const s = f / z2, gx = W / 2 + (x * Xx + y * Xy + z * Xz) * s, gy = H / 2 - (x * U[0] + y * U[1] + z * U[2]) * s; if (gx < -60 || gy < -40 || gx > W + 60 || gy > H + 60) continue;
      const b = (P[0] * x + P[1] * y + P[2] * z) / d, q = b * b - pp; if (q > 0 && -b - Math.sqrt(q) > 0 && -b - Math.sqrt(q) < d - 500) continue; // 被地球挡住
      const lx = i.up[0] * i.lift, ly = i.up[1] * i.lift, lz = i.up[2] * i.lift, zz = z2 + lx * F[0] + ly * F[1] + lz * F[2], s2 = f / zz;
      i.gx = gx; i.gy = gy; i.x = W / 2 + ((x + lx) * Xx + (y + ly) * Xy + (z + lz) * Xz) * s2; i.y = H / 2 - ((x + lx) * U[0] + (y + ly) * U[1] + (z + lz) * U[2]) * s2; i.vis = true; if (layout) this.order.push(i);
    }
    if (C.agl < 30000) for (let k = 0, b = 0; k < 60 && b < 1 && n; k++) { this.occ = (this.occ + 1) % n; const i = L[this.occ]; if (i.vis && !i.sky && i.d < 1.5e5 && !Number.isNaN(i.ground)) { i.blocked = this.occluded(w, i); b++; } else if (!i.vis) i.blocked = false; }
    if (layout) this.layout(W, H); this.cam = { p: P, f: F, u: U, W, H, k: f };
    // 画
    const k = Math.min(1, dt * 7), m = 1 - this.mute; let moving = false, any = 0; for (let j = 0; j < n; j++) { const i = L[j], t = i.vis && this.show ? i.want * m : 0; if (i.a !== t) { i.a += (t - i.a) * (i.vis ? k : 1); if (Math.abs(i.a - t) < .01) i.a = t; moving = true; } if (i.a > 0) any++; }
    const key = `${P[0].toFixed(1)},${P[1].toFixed(1)},${P[2].toFixed(1)},${F[0].toFixed(6)},${F[1].toFixed(6)},${F[2].toFixed(6)},${this.hover},${this.selected},${this.grid.toFixed(2)}`;
    if (moving || key !== this.key || this.dirty) { this.key = key; this.draw(D, any); } this.dirty = this.pend; this.pend = false;
    const t = performance.now() - t0; this.ms.push(t); if (this.ms.length > 600) this.ms.shift();
  }
  private layout(W: number, H: number) {
    const O = this.order, Q = this.rects; Q.length = 0; Q.push(...this.reserve, ...this.lines.rects, ...this.traffic?.rects ?? []); if (this.selected) { const i = O.findIndex(o => o.id === this.selected); if (i > 0) O.unshift(...O.splice(i, 1)); }
    // 已经显示的稍微优先，避免来回切换
    for (const i of O) i.checked = i.pri + (i.want > 0 ? 14 : 0) + (i.id === this.selected ? 1e4 : 0) - Math.log10(1 + i.d) * 3; O.sort((a, b) => b.checked - a.checked); let made = 0;
    for (const i of O) {
      i.want = 0; if (Number.isNaN(i.ground) && i.d < 2e5 || i.blocked && i.id !== this.selected || this.hidden(i.id)) continue; if (!i.sp) { if (made++) { this.pend = true; continue; } i.sp = this.sprite(i); }
      const w = i.sp.tw, h = i.sp.th, G = this.gap(i); let ok = -1;
      for (let s = 0; s < 4 && ok < 0; s++) { const q = (i.slot + s) % 4, x = q === 0 ? i.x + G : q === 1 ? i.x - G - w : i.x - w / 2, y = q < 2 ? i.y - h / 2 : q === 2 ? i.y - h - G : i.y + G; if (x < 2 || y < 2 || x + w > W - 2 || y + h > H - 2) { if (i.gx < 0 || i.gx > W) break; continue; } let hit = false; for (let r = 0; r < Q.length; r += 4) if (x < Q[r + 2] + 5 && x + w > Q[r] - 5 && y < Q[r + 3] + 1 && y + h > Q[r + 1] - 1) { hit = true; break; } if (!hit) { ok = q; Q.push(Math.min(x, i.x - 5), Math.min(y, i.y - 5), Math.max(x + w, i.x + 5), Math.max(y + h, i.y + 5)); } }
      if (ok < 0) continue; i.slot = ok; const e = i.far, d = i.d; i.want = i.id === this.selected ? 1 : clamp((e - d) / (e * .15), 0, 1) * clamp((d - i.near) / (i.near * .3 + 1), 0, 1);
    }
  }
  private draw(D: number, any: number) {
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.canvas.width, this.canvas.height); this.drawn = any; const sky = this.cam && this.mute < .5 && this.show ? this.cam : undefined; if (!any && this.grid <= .02 && !this.lines.on && !this.traffic?.on && !(sky && track(this.ch).length)) return; const L = this.items; if (this.grid > .02) this.ticks(D); if (this.cam && this.mute < .5) { this.traffic?.names(g, D, this.cam, this.reserve); this.lines.draw(g, D, this.cam); } if (sky) arcs(g, D, sky, track(this.ch));
    for (let k = L.length - 1; k >= 0; k--) { const i = L[k]; if (i.a <= 0 || !i.sp) continue; g.globalAlpha = i.a; const x = i.x * D, y = i.y * D;
      if (Math.abs(i.gy - i.y) > 9) { g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = D; g.beginPath(); g.moveTo(i.gx * D, i.gy * D); g.lineTo(x, y); g.stroke(); }
      if (i.kind !== 'region' && i.kind !== 'water') { // 标记：城市和聚居地实心点，避难所空心环，山峰三角；选中时外面加十二刻度细环
        g.save(); g.translate(x, y); g.scale(D, D); const sel = i.id === this.selected, c = sel ? UI.amber : UI.text, q = i.kind === 'city' ? i.pri >= 560 ? 3.4 : 2.9 : 2; g.fillStyle = g.strokeStyle = c; g.shadowColor = 'rgba(8,9,10,.8)'; g.shadowBlur = 4 * D;
        g.beginPath(); if (i.kind === 'mountain') { g.moveTo(0, -3.6); g.lineTo(3.8, 2.8); g.lineTo(-3.8, 2.8); g.closePath(); g.lineWidth = 1.2; g.stroke(); } else if (i.kind === 'vault') { g.arc(0, 0, 3.6, 0, 6.2832); g.lineWidth = 1.6; g.stroke(); } else { g.arc(0, 0, sel ? 3 : q, 0, 6.2832); g.fill(); }
        if (sel || i.id === this.hover) { g.lineWidth = 1.4; g.stroke(RING); if (sel) { g.lineWidth = 2.6; g.stroke(TICKS); } } g.restore(); }
      const s = i.sp, w = s.tw, h = s.th, q = i.slot, G = this.gap(i), tx = q === 0 ? i.x + G : q === 1 ? i.x - G - w : i.x - w / 2, ty = q < 2 ? i.y - h / 2 : q === 2 ? i.y - h - G : i.y + G;
      g.drawImage(s.c, s.x, s.y, s.w, s.h, Math.round(tx * D), Math.round(ty * D), s.w, s.h); }
    g.globalAlpha = 1;
  }
  /** 经纬网透明度，由边界模块给出；数字只标在离屏幕中心最近的一条经线和一条纬线上 */
  grid = 0; private cam?: { p: V3; f: V3; u: V3; W: number; H: number; k: number };
  private ticks(D: number) {
    const c = this.cam; if (!c) return; const g = this.g, { p, f, u } = c, X = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]]; g.font = `${11 * D}px Bahnschrift,"Microsoft YaHei UI",sans-serif`; g.textBaseline = 'bottom'; g.fillStyle = UI.text; g.globalAlpha = this.grid * .5;
    // 只在离屏幕中心最近的一条经线上标纬度、一条纬线上标经度；和地名重叠的不写。地球在屏幕上很小时淡出，免得挤成一团
    const L = Math.hypot(...p), rad = c.k * R / Math.sqrt(Math.max(1, L * L - R * R)), fade = Math.max(0, Math.min(1, (rad - 130) / 90)); if (!fade) return; g.globalAlpha *= fade;
    const at = (lo: number, la: number, t: string) => { const d = llToDir(lo, la), x = d[0] * R - p[0], y = d[1] * R - p[1], z = d[2] * R - p[2], l = Math.hypot(x, y, z); if (-(x * d[0] + y * d[1] + z * d[2]) / l < .3) return; const zz = x * f[0] + y * f[1] + z * f[2]; if (zz <= 0) return; const s = c.k / zz, sx = c.W / 2 + (x * X[0] + y * X[1] + z * X[2]) * s + 4, sy = c.H / 2 - (x * u[0] + y * u[1] + z * u[2]) * s - 2; if (sx < 0 || sy < 0 || sx > c.W || sy > c.H) return;
      const w = t.length * 7; for (const i of this.items) { if (i.a < .1 || !i.sp) continue; const tw = i.sp.tw, th = i.sp.th, G = this.gap(i), q = i.slot, tx = q === 0 ? i.x + G : q === 1 ? i.x - G - tw : i.x - tw / 2, ty = q < 2 ? i.y - th / 2 : q === 2 ? i.y - th - G : i.y + G; if (sx < Math.max(tx + tw, i.x + 6) + 4 && sx + w > Math.min(tx, i.x - 6) - 4 && sy - 13 < ty + th + 2 && sy > ty - 2) return; } g.fillText(t, sx * D, sy * D); };
    const m = scaleTo(p, f, L), ll = dirToLL(m), step = rad > 1500 ? 10 : 20, lo0 = Math.round(ll.lon / step) * step, la0 = Math.max(-60, Math.min(60, Math.round(ll.lat / step) * step));
    for (let la = -80; la <= 80; la += step) at(lo0, la, `${Math.abs(la)}°${la < 0 ? 'S' : la ? 'N' : ''}`); for (let o = -90; o <= 90; o += step) if (o) { const lo = ((lo0 + o + 540) % 360) - 180; at(lo, la0, `${Math.abs(lo)}°${lo < 0 ? 'W' : 'E'}`); }
    g.globalAlpha = 1;
  }
  hit(x: number, y: number): string | undefined {
    if (!this.show || this.mute > .5) return; for (const i of this.items) { if (i.a < .4 || !i.sp) continue; const w = i.sp.tw, h = i.sp.th, q = i.slot, G = this.gap(i), tx = q === 0 ? i.x + G : q === 1 ? i.x - G - w : i.x - w / 2, ty = q < 2 ? i.y - h / 2 : q === 2 ? i.y - h - G : i.y + G; if (x > tx - 2 && x < tx + w + 2 && y > ty - 2 && y < ty + h + 2 || Math.hypot(x - i.x, y - i.y) < 8) return i.id; }
  }
  select(id?: string) { this.selected = id && primary(id); this.dirty = true; }
  touch() { this.dirty = true; }
  /** 界面文字占用的屏幕区域 [x0,y0,x1,y1]，标注不放在这里 */ reserve: number[] = [];
  private gap(i: Item) { return i.id === this.selected ? 24 : 7; }
}
/** 天上的东西和它们最远多远还标着（米） */
const SKY: [string, number][] = [['geo_ring_station', 4e8], ['leo_defense_platform', 3e7], ['lagrange_port', 2e9], ['lagrange_uport', 9e4], ['lagrange_shipyard', 3e4]];
/** 升降舱的弧线：看不见的轨，只在地图上画一道细线。镜头升到两百公里以上才出现 */
function arcs(g: CanvasRenderingContext2D, D: number, c: { p: V3; f: V3; u: V3; W: number; H: number; k: number }, T: V3[][]) {
  const { p, f, u } = c, L = Math.hypot(...p), a = clamp((L - R - 2e5) / 6e5, 0, 1) * .42; if (a <= .01 || !T.length) return; const X = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]], P = new Path2D();
  for (const l of T) { let pen = false; for (const w of l) { const x = w[0] - p[0], y = w[1] - p[1], z = w[2] - p[2], zz = x * f[0] + y * f[1] + z * f[2], d = Math.hypot(x, y, z), b = (p[0] * x + p[1] * y + p[2] * z) / d, q = b * b - L * L + (R - 300) ** 2; if (zz < 1 || q > 0 && -b - Math.sqrt(q) > 0 && -b - Math.sqrt(q) < d) { pen = false; continue; } const s = c.k / zz, sx = (c.W / 2 + (x * X[0] + y * X[1] + z * X[2]) * s) * D, sy = (c.H / 2 - (x * u[0] + y * u[1] + z * u[2]) * s) * D; if (Math.abs(sx) > 3e4 || Math.abs(sy) > 3e4) { pen = false; continue; } if (pen) P.lineTo(sx, sy); else P.moveTo(sx, sy); pen = true; } }
  g.save(); g.lineJoin = g.lineCap = 'round'; g.globalAlpha = a; g.strokeStyle = UI.text; g.lineWidth = 1.1 * D; g.stroke(P); g.restore();
}
const plated = (k: string) => k === 'city' || k === 'town', RING = new Path2D('M-11 0a11 11 0 1 0 22 0a11 11 0 1 0-22 0Z'), TICKS = new Path2D(Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6, c = Math.cos(a), s = Math.sin(a); return `M${(c * 13).toFixed(2)} ${(s * 13).toFixed(2)}L${(c * 16.5).toFixed(2)} ${(s * 16.5).toFixed(2)}`; }).join(''));
const label = (s: string) => { const t = s.replace(/[（(].*$/, '').replace(/\s*[／/].*$/, '').trim(); return t.length > 14 ? t.slice(0, 13) + '…' : t; };
/** 视线和地球的交点方向；看不到地球时取镜头正下方 */
function scaleTo(p: V3, f: V3, L: number): V3 { const b = p[0] * f[0] + p[1] * f[1] + p[2] * f[2], q = b * b - L * L + R * R, t = q > 0 ? -b - Math.sqrt(q) : 0, v: V3 = [p[0] + f[0] * t, p[1] + f[1] * t, p[2] + f[2] * t], l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; }
