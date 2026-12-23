// 地名标注：单独一层 2D 画布，镜头移动时引擎降低渲染分辨率也不会糊字。
// 每帧只做投影和贴图；避让每 6 帧一次，地面高度和遮挡射线每帧各查一两个。
import type { World } from '../../contracts/world.ts';
import { R, llToDir, type V3 } from '../shared/geo.ts';
import { PLACES, existsAt, ownerOf, primary, type Place } from './data.ts';
import { EMBLEM, gearPath } from '../shared/emblem.ts';
import { LOOK, UI, lin } from '../shared/style.ts';
import { spot, type Spot } from './places.ts';

export interface Item {
  id: string; text: string; kind: string; pri: number; /** 最远、最近显示距离（米） */ far: number; near: number; lift: number;
  spot: Spot; w: V3; up: V3; ground: number; a: number; want: number; blocked: boolean; checked: number; x: number; y: number; gx: number; gy: number; d: number; slot: number; vis: boolean; sp?: Sprite; /** 当前归属的势力，决定旗标 */ own?: string;
}
interface Sprite { c: HTMLCanvasElement; x: number; y: number; w: number; h: number; /** 文字宽（CSS 像素） */ tw: number; th: number }
const FAR: Record<string, number> = { city: 2.5e6, town: 3.5e5, vault: 2.6e5, district: 6e4, facility: 6e4, region: 5e5, station: 2.2e4, rail: 6e4, road: 2.4e4, building: 1.1e4, water: 5e5, mountain: 5e5, ship: 3e5, other: 4e4 };
const NEAR: Record<string, number> = { city: 1800, region: 9000, water: 2500, mountain: 5000, district: 500 };
const TIER: Record<string, number> = { city: 5, region: 4, water: 3.4, mountain: 3.4, vault: 3.2, town: 3, district: 2.6, facility: 2, ship: 2, rail: 1.6, station: 1.5, road: 1.4, building: 1.2, other: 1 };
const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;

export class Labels {
  readonly canvas = document.createElement('canvas'); private g = this.canvas.getContext('2d')!; private page?: { c: HTMLCanvasElement; g: CanvasRenderingContext2D; x: number; y: number; h: number };
  items: Item[] = []; show = true; mute = 0; selected?: string; hover?: string; hidden = (_id: string) => false;
  private frame = 0; private cur = 0; private occ = 0; private dpr = 1; private key = ''; private order: Item[] = []; private ch = NaN; readonly ms: number[] = []; drawn = 0; private rects: number[] = []; private dirty = true; private pend = false;
  constructor() { this.canvas.className = 'atlas-labels'; this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'; }
  /** 换章节时重建名单，已有条目的透明度保留 */
  rebuild(w: World, ch = w.chapter, extra: Place[] = []) {
    const old = new Map(this.items.map(i => [i.id, i])); this.ch = ch; this.items = [];
    for (const p of [...PLACES, ...extra]) {
      if (p.same || p.kind === 'virtual' || p.kind === 'planet' || /^v404_/.test(p.id) || !existsAt(p, ch)) continue; const s = spot(p.id, ch); if (!s || s.how === 'parent') continue;
      const k = clamp(.4 + Math.sqrt(p.n) / 6, .4, 3), o = old.get(p.id), same = o && o.spot.site === s.site && o.spot.x === s.x && o.spot.z === s.z, d = s.site.dir(s.x, s.z);
      this.items.push({ id: p.id, text: label(p.name), kind: p.kind, pri: (TIER[p.kind] ?? 1) * 100 + Math.min(99, Math.sqrt(p.n) * 6), far: p.kind === 'city' && p.n > 90 ? 2.6e7 : (FAR[p.kind] ?? 3e4) * k, near: Math.max(NEAR[p.kind] ?? 0, p.kind === 'region' ? (p.size ?? 0) * .2 : 0), lift: p.kind === 'city' ? 90 : p.kind === 'building' ? 24 : p.kind === 'water' || p.kind === 'road' ? 2 : 14,
        spot: s, w: same ? o.w : [d[0] * R, d[1] * R, d[2] * R], up: d, ground: same ? o.ground : NaN, a: o?.a ?? 0, want: 0, blocked: false, checked: 0, x: 0, y: 0, gx: 0, gy: 0, d: 0, slot: o?.slot ?? 0, vis: false, own: plated(p.kind) ? ownerOf(p.id, ch) : undefined, sp: undefined }); const it = this.items[this.items.length - 1]; if (o && o.own === it.own) it.sp = o.sp;
    }
    this.items.sort((a, b) => b.pri - a.pri); this.dirty = true;
  }
  private sprite(it: Item): Sprite {
    const D = this.dpr, big = it.pri >= 560, plate = plated(it.kind), size = big ? 16 : plate ? 14 : it.kind === 'water' || it.kind === 'mountain' || it.kind === 'region' ? 14 : 13, font = `${it.kind === 'water' ? 'italic ' : ''}${plate ? 600 : 500} ${size * D}px "Microsoft YaHei UI","PingFang SC",sans-serif`;
    let p = this.page; if (!p) { const c = document.createElement('canvas'); c.width = c.height = 2048; p = this.page = { c, g: c.getContext('2d')!, x: 0, y: 0, h: 0 }; }
    const look = plate && it.own ? LOOK[it.own] : undefined; p.g.font = font; const h = Math.ceil(size * D * (plate ? 1.62 : 1.5)), flag = look ? h : 0, pad = (plate ? 8 : 5) * D, w = Math.ceil(p.g.measureText(it.text).width + pad * 2 + flag); if (p.x + w + 2 > 2048) { p.x = 0; p.y += p.h + 2; p.h = 0; } if (p.y + h + 2 > 2048) { this.page = undefined; return this.sprite(it); }
    const g = p.g, x = p.x, y = p.y; p.x += w + 2; p.h = Math.max(p.h, h); g.font = font; g.textBaseline = 'middle'; g.lineJoin = 'round';
    if (plate) { // 城市和聚居地：深色底牌，左侧是所属势力的旗标
      g.fillStyle = 'rgba(7,17,28,.84)'; g.fillRect(x, y, w, h); g.fillStyle = big ? UI.amber : UI.edge; g.fillRect(x + flag, y + h - 1.5 * D, w - flag, 1.5 * D);
      if (look) { g.fillStyle = look.main; g.fillRect(x, y, h, h); const c = lin(look.main), e = EMBLEM[look.mark], k = h * .78 / 24; g.save(); g.translate(x + h * .11, y + h * .11); g.scale(k, k); g.fillStyle = g.strokeStyle = .2126 * c[0] + .7152 * c[1] + .0722 * c[2] > .3 ? UI.ink : '#ffffff'; g.lineWidth = 2; g.lineCap = 'round'; if (e.fill) g.fill(new Path2D(e.fill), 'evenodd'); if (e.line) g.stroke(new Path2D(e.line)); g.restore(); }
    } else { g.lineWidth = 3.2 * D; g.strokeStyle = 'rgba(4,13,22,.86)'; g.strokeText(it.text, x + pad, y + h / 2); }
    g.fillStyle = it.kind === 'water' ? '#9fd8f7' : it.kind === 'mountain' ? '#e8dcc0' : it.kind === 'vault' ? UI.holo : big ? '#ffe2ae' : UI.text; g.fillText(it.text, x + flag + pad, y + h / 2);
    return { c: p.c, x, y, w, h, tw: w / D, th: h / D };
  }
  private place(w: World, it: Item) { const s = it.spot, g = w.groundAt(s.site.key, s.x, s.z); it.ground = Math.max(0, g); s.site.toWorld(s.x, it.ground, s.z, it.w); }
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
    for (let k = 0, b = 0; k < 40 && b < 2 && n; k++) { this.cur = (this.cur + 1) % n; const i = L[this.cur]; if (Number.isNaN(i.ground) && i.d < i.far * 1.5) { this.place(w, i); b++; this.dirty = true; } }
    const layout = this.dirty || this.frame % 6 === 0; if (layout) this.order.length = 0;
    for (let k = 0; k < n; k++) {
      const i = L[k], x = i.w[0] - P[0], y = i.w[1] - P[1], z = i.w[2] - P[2], z2 = x * F[0] + y * F[1] + z * F[2], d = i.d = Math.sqrt(x * x + y * y + z * z); i.vis = false;
      const sel = i.id === this.selected; if (z2 <= 0 || (!sel && (d > i.far || d < i.near))) continue;
      const s = f / z2, gx = W / 2 + (x * Xx + y * Xy + z * Xz) * s, gy = H / 2 - (x * U[0] + y * U[1] + z * U[2]) * s; if (gx < -60 || gy < -40 || gx > W + 60 || gy > H + 60) continue;
      const b = (P[0] * x + P[1] * y + P[2] * z) / d, q = b * b - pp; if (q > 0 && -b - Math.sqrt(q) > 0 && -b - Math.sqrt(q) < d - 500) continue; // 被地球挡住
      const lx = i.up[0] * i.lift, ly = i.up[1] * i.lift, lz = i.up[2] * i.lift, zz = z2 + lx * F[0] + ly * F[1] + lz * F[2], s2 = f / zz;
      i.gx = gx; i.gy = gy; i.x = W / 2 + ((x + lx) * Xx + (y + ly) * Xy + (z + lz) * Xz) * s2; i.y = H / 2 - ((x + lx) * U[0] + (y + ly) * U[1] + (z + lz) * U[2]) * s2; i.vis = true; if (layout) this.order.push(i);
    }
    if (C.agl < 30000) for (let k = 0, b = 0; k < 60 && b < 1 && n; k++) { this.occ = (this.occ + 1) % n; const i = L[this.occ]; if (i.vis && i.d < 1.5e5 && !Number.isNaN(i.ground)) { i.blocked = this.occluded(w, i); b++; } else if (!i.vis) i.blocked = false; }
    if (layout) this.layout(W, H); this.cam = { p: P, f: F, u: U, W, H, k: f };
    // 画
    const k = Math.min(1, dt * 7), m = 1 - this.mute; let moving = false, any = 0; for (let j = 0; j < n; j++) { const i = L[j], t = i.vis && this.show ? i.want * m : 0; if (i.a !== t) { i.a += (t - i.a) * (i.vis ? k : 1); if (Math.abs(i.a - t) < .01) i.a = t; moving = true; } if (i.a > 0) any++; }
    const key = `${P[0].toFixed(1)},${P[1].toFixed(1)},${P[2].toFixed(1)},${F[0].toFixed(6)},${F[1].toFixed(6)},${F[2].toFixed(6)},${this.hover},${this.selected},${this.grid.toFixed(2)}`;
    if (moving || key !== this.key || this.dirty) { this.key = key; this.draw(D, any); } this.dirty = this.pend; this.pend = false;
    const t = performance.now() - t0; this.ms.push(t); if (this.ms.length > 600) this.ms.shift();
  }
  private layout(W: number, H: number) {
    const O = this.order, Q = this.rects; Q.length = 0; if (this.selected) { const i = O.findIndex(o => o.id === this.selected); if (i > 0) O.unshift(...O.splice(i, 1)); }
    // 已经显示的稍微优先，避免来回切换
    for (const i of O) i.checked = i.pri + (i.want > 0 ? 14 : 0) + (i.id === this.selected ? 1e4 : 0) - Math.log10(1 + i.d) * 3; O.sort((a, b) => b.checked - a.checked); let made = 0;
    for (const i of O) {
      i.want = 0; if (Number.isNaN(i.ground) && i.d < 2e5 || i.blocked && i.id !== this.selected || this.hidden(i.id)) continue; if (!i.sp) { if (made++) { this.pend = true; continue; } i.sp = this.sprite(i); }
      const w = i.sp.tw, h = i.sp.th; let ok = -1;
      for (let s = 0; s < 4 && ok < 0; s++) { const q = (i.slot + s) % 4, x = q === 0 ? i.x + 9 : q === 1 ? i.x - 9 - w : i.x - w / 2, y = q < 2 ? i.y - h / 2 : q === 2 ? i.y - h - 8 : i.y + 8; if (x < 2 || y < 2 || x + w > W - 2 || y + h > H - 2) { if (i.gx < 0 || i.gx > W) break; continue; } let hit = false; for (let r = 0; r < Q.length; r += 4) if (x < Q[r + 2] + 5 && x + w > Q[r] - 5 && y < Q[r + 3] + 1 && y + h > Q[r + 1] - 1) { hit = true; break; } if (!hit) { ok = q; Q.push(Math.min(x, i.x - 5), Math.min(y, i.y - 5), Math.max(x + w, i.x + 5), Math.max(y + h, i.y + 5)); } }
      if (ok < 0) continue; i.slot = ok; const e = i.far, d = i.d; i.want = i.id === this.selected ? 1 : clamp((e - d) / (e * .15), 0, 1) * clamp((d - i.near) / (i.near * .3 + 1), 0, 1);
    }
  }
  private draw(D: number, any: number) {
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.canvas.width, this.canvas.height); this.drawn = any; if (!any && this.grid <= .02) return; const L = this.items; if (this.grid > .02) this.ticks(D);
    for (let k = L.length - 1; k >= 0; k--) { const i = L[k]; if (i.a <= 0 || !i.sp) continue; g.globalAlpha = i.a; const x = i.x * D, y = i.y * D, hot = i.id === this.hover || i.id === this.selected;
      if (Math.abs(i.gy - i.y) > 9) { g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = D; g.beginPath(); g.moveTo(i.gx * D, i.gy * D); g.lineTo(x, y); g.stroke(); }
      if (i.kind !== 'region' && i.kind !== 'water') { // 标记：城市菱形，避难所齿轮，山峰三角，其他小圆点
        const c = hot ? UI.amber : i.kind === 'vault' ? UI.holo : i.kind === 'city' ? '#ffffff' : UI.text; g.save(); g.translate(x, y); g.scale(D, D); g.fillStyle = c; g.strokeStyle = 'rgba(4,13,22,.9)'; g.lineWidth = 1.5;
        if (i.kind === 'vault') { g.stroke(GEAR); g.fill(GEAR, 'evenodd'); } else { g.beginPath(); if (i.kind === 'mountain') { g.moveTo(0, -4); g.lineTo(4, 3); g.lineTo(-4, 3); g.closePath(); } else if (i.kind === 'city') { g.moveTo(0, -4.8); g.lineTo(4.8, 0); g.lineTo(0, 4.8); g.lineTo(-4.8, 0); g.closePath(); } else g.arc(0, 0, 2.4, 0, 6.2832); g.stroke(); g.fill(); }
        if (i.id === this.selected) { g.strokeStyle = UI.amber; g.lineWidth = 1.6; g.stroke(RETICLE); } g.restore(); }
      const s = i.sp, w = s.tw, h = s.th, q = i.slot, tx = q === 0 ? i.x + 9 : q === 1 ? i.x - 9 - w : i.x - w / 2, ty = q < 2 ? i.y - h / 2 : q === 2 ? i.y - h - 8 : i.y + 8;
      if (hot && !plated(i.kind)) { g.fillStyle = 'rgba(7,17,28,.84)'; g.fillRect(tx * D, ty * D, s.w, s.h); } g.drawImage(s.c, s.x, s.y, s.w, s.h, Math.round(tx * D), Math.round(ty * D), s.w, s.h); if (hot) { g.strokeStyle = UI.amber; g.lineWidth = 1.5 * D; g.strokeRect(Math.round(tx * D), Math.round(ty * D), s.w, s.h); } }
    g.globalAlpha = 1;
  }
  /** 经纬网透明度，由边界模块给出；数字标在 20° 的交点上 */
  grid = 0; private cam?: { p: V3; f: V3; u: V3; W: number; H: number; k: number };
  private ticks(D: number) {
    const c = this.cam; if (!c) return; const g = this.g, { p, f, u } = c, X = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]]; g.font = `${11 * D}px Bahnschrift,"Microsoft YaHei UI",sans-serif`; g.textBaseline = 'bottom'; g.fillStyle = UI.holo; g.globalAlpha = this.grid * .6;
    for (let la = -60; la <= 60; la += 20) for (let lo = -180; lo < 180; lo += 20) { const d = llToDir(lo, la), x = d[0] * R - p[0], y = d[1] * R - p[1], z = d[2] * R - p[2], l = Math.hypot(x, y, z); if (-(x * d[0] + y * d[1] + z * d[2]) / l < .42) continue; const zz = x * f[0] + y * f[1] + z * f[2]; if (zz <= 0) continue; const s = c.k / zz, sx = c.W / 2 + (x * X[0] + y * X[1] + z * X[2]) * s, sy = c.H / 2 - (x * u[0] + y * u[1] + z * u[2]) * s; if (sx < 0 || sy < 0 || sx > c.W || sy > c.H) continue; g.fillText(`${Math.abs(la)}°${la < 0 ? 'S' : la ? 'N' : ''} ${Math.abs(lo)}°${lo < 0 ? 'W' : 'E'}`, (sx + 4) * D, (sy - 2) * D); }
    g.globalAlpha = 1;
  }
  hit(x: number, y: number): string | undefined {
    if (!this.show || this.mute > .5) return; for (const i of this.items) { if (i.a < .4 || !i.sp) continue; const w = i.sp.tw, h = i.sp.th, q = i.slot, tx = q === 0 ? i.x + 9 : q === 1 ? i.x - 9 - w : i.x - w / 2, ty = q < 2 ? i.y - h / 2 : q === 2 ? i.y - h - 8 : i.y + 8; if (x > tx - 2 && x < tx + w + 2 && y > ty - 2 && y < ty + h + 2 || Math.hypot(x - i.x, y - i.y) < 8) return i.id; }
  }
  select(id?: string) { this.selected = id && primary(id); this.dirty = true; }
  touch() { this.dirty = true; }
}
const plated = (k: string) => k === 'city' || k === 'town', GEAR = new Path2D(gearPath(0, 0, 6, 8, 1.7) + 'M-2.2 0a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0-4.4 0Z'), RETICLE = new Path2D(gearPath(0, 0, 15, 12, 2.6));
const label = (s: string) => { const t = s.replace(/[（(].*$/, '').replace(/\s*[／/].*$/, '').trim(); return t.length > 14 ? t.slice(0, 13) + '…' : t; };
