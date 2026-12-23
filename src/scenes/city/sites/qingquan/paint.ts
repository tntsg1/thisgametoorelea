// 清泉市自己往地面贴图上画的：核弹坑、菌毯、河
import { clamp, noise2, rng } from '../../../../shared/noise.ts';
import { Batch, WATER, css, line, type Pic, type View } from '../../paper.ts';
import { C as MC, mx as blend } from '../../pal.ts';
import { CENTER, RIVER, RIVER_V } from '../../plan.ts';
import type { P } from '../../poly.ts';
import { hiveAt } from './height.ts';

const { concrete, soil, graphite, flesh, fleshDark } = MC, mix3 = blend;
/** 弹坑和爆心周围：沙土底色与放射状冲击痕迹 */
export function crater(g: Pic, v: View) {
  const R = 3500; if (v.maxX < -R || v.minX > R || v.maxZ < CENTER[1] - R || v.minZ > CENTER[1] + R) return; const q = g.createRadialGradient(CENTER[0], CENTER[1], 300, CENTER[0], CENTER[1], R); q.addColorStop(0, css(blend(MC.soil, MC.alloy, .45, .9))); q.addColorStop(.38, css(blend(MC.soil, MC.alloy, .4, .99))); q.addColorStop(.5, css(blend(MC.asphalt, MC.sand, .2, 1.22), .95)); q.addColorStop(.72, css(blend(MC.soil, MC.alloy, .45, .83), .55)); q.addColorStop(1, css(blend(MC.asphalt, MC.sand, .4, 1.02), 0)); g.fillStyle = q; g.fillRect(-R, CENTER[1] - R, R * 2, R * 2);
  const r = rng(6351); g.lineCap = 'round'; for (let i = 0; i < 150; i++) { const a = r() * 6.283, d0 = 1250 + r() * 600, d1 = d0 + 200 + r() * 1500, w = 6 + r() * 46; g.beginPath(); g.moveTo(CENTER[0] + Math.cos(a) * d0, CENTER[1] + Math.sin(a) * d0); g.lineTo(CENTER[0] + Math.cos(a + .02) * d1, CENTER[1] + Math.sin(a + .02) * d1); g.lineWidth = w; g.strokeStyle = r() < .5 ? css(blend(MC.sand, MC.graphite, .1, .96), .16) : css(blend(MC.soil, MC.graphite, .45, .99), .16); g.stroke(); }
}
/** 菌毯：沿街铺开的深色菌丝网 */
export function carpet(g: Pic, v: View) {
  if (v.chapter >= 660 || v.pxPerM < .004) return; const step = clamp(5 / v.pxPerM, 9, 170), x0 = Math.max(v.minX, -6500), x1 = Math.min(v.maxX, 6500), z0 = Math.max(v.minZ, CENTER[1] - 6500), z1 = Math.min(v.maxZ, CENTER[1] + 6500); if (x0 > x1 || z0 > z1) return; const dead = v.chapter >= 640, B = new Batch();
  for (let i = Math.floor(x0 / step); i <= x1 / step; i++) for (let j = Math.floor(z0 / step); j <= z1 / step; j++) { const x = (i + .5) * step, z = (j + .5) * step, h = hiveAt(x, z); if (h <= .02) continue; const n = noise2(x / 60, z / 60, 7) * .5 + noise2(x / 210, z / 210, 8) * .6; if (n > h * 1.5 - .55) continue; const t = noise2(x / 35, z / 35, 9) * .5 + .5, q: P[] = []; for (let k = 0; k < 6; k++) { const a = k * 1.047 + i, d = step * (.62 + .3 * noise2(i + k, j, 10)); q.push([x + Math.cos(a) * d, z + Math.sin(a) * d]); } B.poly(q, dead ? mix3(blend(concrete, soil, .5, .7), blend(soil, graphite, .4), t) : mix3(blend(fleshDark, graphite, .2, .85), blend(fleshDark, flesh, .5), t * t), .67); }
  B.flush(g);
}

/** 水面由引擎画；极远处一格大于河宽，水面网格会断成虚线，所以补一条与水同色的线 */
export function water(g: Pic, v: View) {
  const px = v.pxPerM; if (px > .022 || v.maxZ < 19000 || v.minZ > 38000) return; const L: P[] = [], R: P[] = []; RIVER.forEach((q, i) => { const a = RIVER[Math.max(0, i - 1)], b = RIVER[Math.min(RIVER.length - 1, i + 1)], x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z) || 1, w = Math.max(RIVER_V.hw[i], .4 / px); L.push([q[0] - z / l * w, q[1] + x / l * w]); R.push([q[0] + z / l * w, q[1] - x / l * w]); }); g.fillStyle = css(WATER); g.beginPath(); line(g, [...L, ...R.reverse()]); g.closePath(); g.fill();
}
