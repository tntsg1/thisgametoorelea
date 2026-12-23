// 往地面贴图上画的东西：坝后露出来的黑土地（618）。引擎的淤泥材质偏黄，这里按原来的淹没线染成深色湿土，边缘一层比一层淡，像水退下去留下的印子。
import type { Pic, View } from '../../paper.ts';
import { C as MC, mx } from '../../pal.ts';
import { Path, type P } from '../../poly.ts';
import { noise2 } from '../../../../shared/noise.ts';
import { CANAL, LV, T } from './plan.ts';
import { DAM_L, base, damST, drained } from './terrain.ts';

/** 等高线：把低于 lv 的格子描成闭合折线（行进方格） */
function contour(x0: number, z0: number, x1: number, z1: number, s: number, f: (x: number, z: number) => number): P[][] {
  const nx = Math.round((x1 - x0) / s), nz = Math.round((z1 - z0) / s), V = new Float32Array((nx + 1) * (nz + 1)); for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) V[j * (nx + 1) + i] = i && j && i < nx && j < nz ? f(x0 + i * s, z0 + j * s) : 1;
  const next = new Map<string, [string, P]>(), at = (i: number, j: number) => V[j * (nx + 1) + i], H = (i: number, j: number): [string, P] => { const a = at(i, j), b = at(i + 1, j); return [`h${i},${j}`, [x0 + (i + a / (a - b)) * s, z0 + j * s]]; }, W = (i: number, j: number): [string, P] => { const a = at(i, j), b = at(i, j + 1); return [`v${i},${j}`, [x0 + i * s, z0 + (j + a / (a - b)) * s]]; };
  const pt = new Map<string, P>(), link = (a: [string, P], b: [string, P]) => { pt.set(a[0], a[1]); next.set(a[0], b); pt.set(b[0], b[1]); };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = (at(i, j) < 0 ? 1 : 0) | (at(i + 1, j) < 0 ? 2 : 0) | (at(i + 1, j + 1) < 0 ? 4 : 0) | (at(i, j + 1) < 0 ? 8 : 0); if (!k || k === 15) continue; const n = () => H(i, j), q = () => H(i, j + 1), w = () => W(i, j), e = () => W(i + 1, j);
    switch (k) { case 1: link(n(), w()); break; case 2: link(e(), n()); break; case 3: link(e(), w()); break; case 4: link(q(), e()); break; case 5: link(n(), w()); link(q(), e()); break; case 6: link(q(), n()); break; case 7: link(q(), w()); break; case 8: link(w(), q()); break; case 9: link(n(), q()); break; case 10: link(e(), n()); link(w(), q()); break; case 11: link(e(), q()); break; case 12: link(w(), e()); break; case 13: link(n(), e()); break; case 14: link(w(), n()); break; } }
  const out: P[][] = []; while (next.size) { const [k0] = next.keys(); let k = k0; const p: P[] = []; for (let n = 0; n < 2e4; n++) { const e = next.get(k); if (!e) break; next.delete(k); p.push(pt.get(k)!); k = e[0]; if (k === k0) break; } if (p.length > 4) out.push(p); } return out;
}
let rings: Path2D[] | undefined;
const css = (c: readonly number[], a: number) => `rgba(${c.map(v => Math.round(v * 255)).join()},${a})`;
export function blackLand(g: Pic, v: View) {
  if (v.chapter < T.dam1 || v.maxX < -9700 || v.minX > -1500 || v.maxZ < -9200 || v.minZ > 3400) return;
  rings ??= [.9, .1, -1, -3].map(d => { const path = new Path2D(); for (const p of contour(-9800, -9400, -1400, 3600, 60, (x, z) => (drained(x, z) ? base(x, z) - LV.flood - d + 1.3 * noise2(x / 260, z / 260, 301) + .7 * noise2(x / 95, z / 95, 302) : 5))) { if (Math.abs(p.reduce((s, q, i) => { const o = p[(i + 1) % p.length]; return s + q[0] * o[1] - o[0] * q[1]; }, 0)) < 5e4) continue; /* 城里零星的小洼地早就冲刷干净、踩平了，不画 */ const mid = (i: number): P => { const a = p[i % p.length], b = p[(i + 1) % p.length]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }, o = mid(0); path.moveTo(o[0], o[1]); for (let i = 1; i <= p.length; i++) { const q = p[i % p.length], m = mid(i); path.quadraticCurveTo(q[0], q[1], m[0], m[1]); } path.closePath(); } return path; });
  const old = v.chapter >= 900, c = [mx(MC.soil, MC.graphite, .35, .74), mx(MC.soil, MC.graphite, .4, .66), mx(MC.soil, MC.graphite, .5, .6), mx(MC.soil, MC.graphite, .55, .56)]; rings.forEach((p, i) => { g.fillStyle = css(old ? mx(c[i], MC.olive, .3) : c[i], [.4, .5, .5, .45][i]); g.fill(p, 'evenodd'); }); fields(g, v, rings[2]);
}

const A = -.09, UX = Math.cos(A), UZ = Math.sin(A), O: P = [-5600, -6000], BW = 820, BH = 460, NX = 4, NZ = 6, hash = (i: number, j: number, k = 0) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
/** 开垦：竣工后先挖排水沟，从渠边往外一片片翻地下种。原文只写了能多出几十万亩地，田块大小和进度是推测。田比四新区北沿更靠北 */
const opened = (x: number, z: number, ch: number) => { const c = canal.at(x, z), r = 700 + (ch - T.dam1) * 8 + 500 * noise2(x / 900, z / 900, 303); return c < r; };
let canalP: Path; const canal = { at: (x: number, z: number) => (canalP ??= new Path([CANAL], 9000)).near(x, z)?.d ?? 9000 };
function fields(g: Pic, v: View, clip: Path2D) {
  const Z1 = -2950; if (v.minZ > Z1) return; const px = v.pxPerM, at = (s: number, t: number): P => [O[0] + UX * s - UZ * t, O[1] + UZ * s + UX * t], inv = (x: number, z: number): P => [(x - O[0]) * UX + (z - O[1]) * UZ, -(x - O[0]) * UZ + (z - O[1]) * UX], cs = [inv(v.minX, v.minZ), inv(v.maxX, v.minZ), inv(v.minX, v.maxZ), inv(v.maxX, v.maxZ)];
  const s0 = Math.min(...cs.map(c => c[0])), s1 = Math.max(...cs.map(c => c[0])), t0 = Math.min(...cs.map(c => c[1])), t1 = Math.max(...cs.map(c => c[1])), quad = (a: number, b: number, c: number, d: number) => { g.beginPath(); for (const [s, t] of [[a, b], [c, b], [c, d], [a, d]]) { const q = at(s, t); g.lineTo(q[0], q[1]); } g.closePath(); }, line = (a: number, b: number, c: number, d: number, w: number, col: string) => { const p = at(a, b), q = at(c, d); g.strokeStyle = col; g.lineWidth = Math.max(w, .7 / px); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); };
  g.save(); g.clip(clip, 'evenodd'); g.beginPath(); g.rect(-9900, -9500, 8600, Z1 + 9500); g.clip();
  const soil = mx(MC.soil, MC.graphite, .42, .66), dry = mx(MC.soil, MC.concrete, .22, .84), track = mx(MC.soil, MC.concrete, .5, .92), wet = mx(MC.graphite, MC.vaultBlue, .25, .55), crop = [mx(MC.olive, MC.soil, .3, .92), mx(MC.olive, MC.soil, .15, .8), mx(MC.olive, MC.soil, .5, 1.02), mx(MC.soil, MC.concrete, .34, 1.02)];
  for (let i = Math.floor(s0 / BW); i <= s1 / BW; i++) for (let j = Math.floor(t0 / BH); j <= t1 / BH; j++) {
    const S0 = i * BW, T0 = j * BH, m = at(S0 + BW / 2, T0 + BH / 2); if (!opened(m[0], m[1], v.chapter)) { if (hash(i, j, 9) < .7) line(S0, T0, S0 + BW, T0, 2.2, css(wet, .45)); continue; }
    const w = (BW - 14) / NX, h = (BH - 12) / NZ; for (let a = 0; a < NX; a++) for (let b = 0; b < NZ; b++) {
      { /* 坝脚和溢洪道下游是护坦、便道，不种地 */ const q = at(S0 + 7 + (a + .5) * w, T0 + 6 + (b + .5) * h), [ds, u] = damST(q[0], q[1]); if (ds > -260 && ds < DAM_L + 260 && Math.abs(u) < 330) continue; }
      const k = hash(i * NX + a, j * NZ + b), age = (v.chapter - T.dam1) / 200, x0 = S0 + 7 + a * w, y0 = T0 + 6 + b * h, sown = hash(i * NX + a, j * NZ + b, 3) < .28 + age * .5; g.fillStyle = css(sown ? crop[Math.floor(k * 4)] : k < .5 ? soil : dry, sown ? .62 : .5); quad(x0 + 1.2, y0 + 1.2, x0 + w - 1.2, y0 + h - 1.2); g.fill();
      if (px > .35) { const c = css(mx(MC.soil, MC.graphite, .5, .58), sown ? .3 : .22), st = Math.max(1.6, 3 / px); for (let y = y0 + 2; y < y0 + h - 1.5; y += st) line(x0 + 2, y, x0 + w - 2, y, st * .36, c); } line(x0, y0, x0, y0 + h, 1.4, css(wet, .6)); line(x0, y0, x0 + w, y0, .9, css(wet, .45)); }
    line(S0, T0, S0 + BW, T0, 4.2, css(track, .85)); line(S0, T0, S0, T0 + BH, 5, css(track, .9)); line(S0 + 5, T0, S0 + 5, T0 + BH, 2.4, css(wet, .8)); line(S0, T0 + 4.4, S0 + BW, T0 + 4.4, 1.8, css(wet, .7));
  }
  g.restore();
}
