// 百科里的位置图：一个势力占着哪些地方，或者几处地点在哪里。平时是画好不动的一张图，数据和首页的地球用同一份。
import { h } from '../../ui/dom.ts';
import { byId, META, ownerOf, primary } from '../../atlas/data.ts';
import { spot, spotLL } from '../../atlas/places.ts';
import { NET as C } from '../look.ts';
import type { Ctx } from '../core.ts';
import { boss, get, placeNm } from '../db.ts';
import { COLS, decodeEarth, LAT0, ROWS, STEP, type EarthData } from './earthdata.ts';
import { font } from './pane.ts';
import { perch } from './perch.ts';

let data: Promise<EarthData> | undefined; const D2 = Math.PI / 180, rgb = (s: string) => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
/** 这一章里，每一片是不是归 ids 里的某一家（归它管的也算） */
const mine = (D: EarthData, ids: string[], ch: number) => D.groups.map(g => { let o = ownerOf(g, ch); for (let n = 0; o && n < 4; n++) { if (ids.includes(o)) return ids.indexOf(o) + 1; const e = get(o); o = e && boss(e, ch)?.i || ''; } return 0; });
interface Dot { lon: number; lat: number; name: string }
/** 画一张。lon、lat 是正对着人的地方；zoom 是放大几倍，1 就是整个球 */
const paint = (cv: HTMLCanvasElement, D: EarthData, own: number[], lon: number, lat: number, zoom: number, dots: Dot[]) => {
  const W = cv.width, H = cv.height, r = Math.min(2, devicePixelRatio || 1), c = cv.getContext('2d')!, R = Math.min(W, H) / 2 * .94 * zoom, im = c.createImageData(W, H), p = im.data, sl = Math.sin(lat * D2), cl = Math.cos(lat * D2), land = rgb('#dde4ee'), hot = rgb(C.blue), two = rgb('#8fb2ff'), free = rgb('#eef2f7');
  const inv = (x: number, y: number): [number, number] | undefined => { const X = (x - W / 2) / R, Y = (H / 2 - y) / R, q = X * X + Y * Y; if (q > 1) return undefined; const Z = Math.sqrt(1 - q); return [(lon + Math.atan2(X, Z * cl - Y * sl) / D2 + 540) % 360 - 180, Math.asin(Y * cl + Z * sl) / D2]; };
  // 每个像素四个取样点里取一个，边缘再混一次，够圆就行
  const cell = (q: [number, number]) => { const j = Math.floor((q[1] - LAT0) / STEP); if (j < 0 || j >= ROWS) return -1; return j * COLS + (Math.floor((q[0] + 180) / STEP) % COLS); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let a = 0, R3 = 0, G = 0, B = 0; for (const [u, v] of [[.25, .25], [.75, .75]]) { const q = inv(x + u, y + v); if (!q) continue; const k = cell(q), A = k < 0 ? 255 : D.A[k], w = A < 250 ? own[A] : 0, col = k < 0 || !D.H[k] && A === 255 ? undefined : w === 1 ? hot : w ? two : A === 254 ? free : land; a++; const z = col ?? [255, 255, 255]; R3 += z[0]; G += z[1]; B += z[2]; } if (!a) continue; const i = (y * W + x) * 4; p[i] = R3 / a; p[i + 1] = G / a; p[i + 2] = B / a; p[i + 3] = a * 127.5; }
  c.putImageData(im, 0, 0); const to = (o: number, t: number): [number, number, number] => { const a = (o - lon) * D2, b = t * D2, X = Math.cos(b) * Math.sin(a), Y = Math.sin(b) * cl - Math.cos(b) * Math.cos(a) * sl, Z = Math.sin(b) * sl + Math.cos(b) * Math.cos(a) * cl; return [W / 2 + X * R, H / 2 - Y * R, Z]; };
  // 海岸线、界线：同一家的地盘中间不画
  c.lineJoin = 'round'; const L = D.L; for (const sea of [false, true]) { c.beginPath(); for (let i = 0; i < L.length;) { const n = L[i], s = L[i + 1] & 65535, a = s & 255, b = s >> 8, coast = a > 253 && a === 255 || b === 255, show = coast === sea && (coast || a !== b && !(own[a] && own[a] === own[b])); if (show) { let pen = false; for (let k = 0; k < n; k++) { const [x, y, z] = to(L[i + 2 + k * 2] / 100, L[i + 3 + k * 2] / 100); if (z < .02) { pen = false; continue; } if (pen) c.lineTo(x, y); else c.moveTo(x, y); pen = true; } } i += 2 + n * 2; } c.lineWidth = (sea ? .9 : .6) * r; c.strokeStyle = sea ? '#8b9db5' : '#ffffff'; c.stroke(); }
  c.lineWidth = r; c.strokeStyle = C.wire; if (zoom <= 1.05) { c.beginPath(); c.arc(W / 2, H / 2, R, 0, 7); c.stroke(); }
  // 地点：先画圆点，再给名字找位置；离得远的拉一根细线
  c.font = font(12.5 * r, 500); c.textBaseline = 'middle'; c.textAlign = 'left'; const P = dots.flatMap(d => { const [x, y, z] = to(d.lon, d.lat); return z < 0 ? [] : [{ x, y, w: c.measureText(d.name).width, name: d.name }]; }), S = perch(P, W, H, r);
  c.lineWidth = r; c.strokeStyle = C.wire; S.forEach((q, i) => { if (!q[2]) return; const { x, y, w } = P[i]; c.beginPath(); c.moveTo(x, y); c.lineTo(Math.max(q[0], Math.min(q[0] + w, x)), q[1]); c.stroke(); });
  for (const { x, y } of P) { c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 5 * r, 0, 7); c.fill(); c.fillStyle = C.blue; c.beginPath(); c.arc(x, y, 3.4 * r, 0, 7); c.fill(); }
  P.forEach((d, i) => { const [X, Y] = S[i]; c.lineWidth = 3.5 * r; c.strokeStyle = '#fff'; c.strokeText(d.name, X, Y); c.fillStyle = C.ink; c.fillText(d.name, X, Y); }); for (const { x, y } of P) { c.fillStyle = C.blue; c.beginPath(); c.arc(x, y, 3.4 * r, 0, 7); c.fill(); }
};
const dotOf = (id: string, ch: number): Dot[] => { const p = byId.get(primary(id)), s = p && spot(p.id, ch); return p && s ? [{ ...spotLL(s), name: placeNm(p, ch).replace(/[（(].*$/, '') }] : []; };
/** 把几处地方框进来要对着哪里、放大几倍 */ const fit = (P: Dot[]): [number, number, number] => { const lo = P.map(p => p.lon), la = P.map(p => p.lat), a = (Math.min(...lo) + Math.max(...lo)) / 2, b = (Math.min(...la) + Math.max(...la)) / 2, half = Math.max(3.2, (Math.max(...lo) - Math.min(...lo)) * Math.cos(b * D2) * .8, (Math.max(...la) - Math.min(...la)) * .95); return [a, b, Math.min(18, 1 / Math.sin(Math.min(80, half) * D2))]; };
const frame = (w: number, hh: number) => { const r = Math.min(2, devicePixelRatio || 1), cv = h('canvas', { class: 'where', width: w * r, height: hh * r }); return cv; };
const load = (c: Ctx) => data ??= c.world.assets.bytes('assets/net/earth.bin').then(decodeEarth);
/** 有没有画得出来的地盘 */ export const landed = (id: string) => Object.values(META.own).some(L => L.some(o => o[1] === id));
/** 疆域图 */
export const realm = (c: Ctx, ids: string[], ch: number, w = 268, hh = 268) => { const cv = frame(w, hh); void load(c).then(D => { const own = mine(D, ids, ch); let x = 0, y = 0, z = 0; const S: [number, number, number][] = [], big = new Set(own.flatMap((o, i) => o ? [i] : [])); /* 大片的地隔几格取一个点，小块的地每格都取 */
  for (let k = 0; k < D.A.length; k++) { const a = D.A[k]; if (a > 250 || !big.has(a)) continue; const lo = (k % COLS * STEP - 180) * D2, la = (Math.floor(k / COLS) * STEP + LAT0) * D2, q = Math.cos(la), v: [number, number, number] = [q * Math.sin(lo), Math.sin(la), q * Math.cos(lo)]; x += v[0] * q; y += v[1] * q; z += v[2] * q; if (S.length < 400 || k % 11 === 0) S.push(v); }
  if (!S.length) { /* 只有几座城，格子里显不出来：标成点 */ const P = D.groups.flatMap((g, i) => own[i] ? dotOf(g, ch) : []).slice(0, 5); if (P.length) { paint(cv, D, own, ...fit(P), P); cv.classList.add('on'); } else cv.closest('figure')?.classList.add('none'); return; } const l = Math.hypot(x, y, z), far = Math.acos(Math.max(-1, Math.min(1, S.reduce((m, v) => Math.min(m, (v[0] * x + v[1] * y + v[2] * z) / l), 1)))) / D2, near = far < 14; /* 地盘小的，拉近了看 */
  paint(cv, D, own, Math.atan2(x, z) / D2, Math.asin(y / l) / D2 * (near ? 1 : .8), near ? Math.min(12, 1 / Math.sin(Math.max(4.5, far * 2.6) * D2)) : 1, []); cv.classList.add('on'); }); return cv; };
/** 地点图：把几处地方框进来 */
export const spots = (c: Ctx, ids: string[], ch: number, w = 268, hh = 200) => { const cv = frame(w, hh), P = ids.flatMap(id => dotOf(id, ch)); if (!P.length) return cv; void load(c).then(D => { paint(cv, D, D.groups.map(() => 0), ...fit(P), P); cv.classList.add('on'); }); return cv; };
