// 旧战场（438）：两条战壕被弹坑截成一段一段，满地烂泥；坏掉的坦克、装甲车、火炮和零碎，拾荒的人散在里面；西北边是枯死的松林，林边有食尸鬼在刨尸体。
// 推测的：战壕之间的交通壕、铁丝网、每样残骸的数目和位置。弹坑和烂泥由 plan.ts 直接做在地形上。
import { rng } from '../../../../shared/noise.ts';
import { place } from '../../kit.ts';
import { Site, T, crate, face, jig, razor, sandbags, truck, walk } from '../../north/kit.ts';
import { C as MC, mx } from '../../pal.ts';
import type { P } from '../../poly.ts';
import { ditch } from '../ruigu/lib.ts';
import { ifv } from '../ruigu/wreck.ts';
import { person } from '../xizhou/folk.ts';
import { gun } from '../xizhou/war.ts';
import { LEGION, MIRE, ghoul, litter, pine, tank } from './models.ts';
import { WAR, mudAt, pits, woodAt } from './plan.ts';

/** 前后两条战壕：军团在西南，大裂谷的军队从东边来 */
const LINES: P[][] = [[[1560, -2380], [1480, -1900], [1610, -1380], [1500, -860], [1640, -340], [1590, 160], [1760, 620]], [[1130, -2050], [1090, -1560], [1190, -1080], [1080, -600], [1170, -120], [1140, 330]]], LINKS: P[][] = [[[1090, -1560], [1300, -1520], [1560, -1480]], [[1080, -600], [1290, -660], [1530, -720]], [[1140, 90], [1330, 30], [1600, 60]]];
const bad = (x: number, z: number, m = mudAt(x, z)) => { const q = pits(x, z, m); return q.d < -.45 || q.rim > .6; };
export const field = place('hs:field', [[-1700, -2900], [3900, -2900], [3900, 1700], [-1700, 1700]], [WAR], (ch, e) => {
  if (ch < WAR) return; const S = new Site(e, [0, 0]), r = rng(438);
  // 烂泥：炮火翻过、雨水泡过的地发黑，越靠近战壕越密
  for (let i = 0, g = 0; i < 620 && g < 9000; g++) { const l = LINES[g % 5 < 3 ? 0 : 1], k = 1 + Math.floor(r() * (l.length - 1)), u = r(), w = (r() - .5) * (g % 4 ? 900 : 2400), x = l[k - 1][0] + (l[k][0] - l[k - 1][0]) * u + w, z = l[k - 1][1] + (l[k][1] - l[k - 1][1]) * u + (r() - .5) * 260, m = mudAt(x, z); if (r() > m) continue; i++; S.spot(x, z, 12 + r() ** 2 * 62, jig(MIRE, .82 + r() * .3), .34 + .34 * m, .5, i + 700); }
  // 战壕：掉进弹坑的几截没有了
  [...LINES, ...LINKS].forEach((l, k) => { let run: P[] = []; const cut = () => { if (run.length > 1) ditch(S, run, 40 + k, false); run = []; }; walk(l, 9, (x, z) => { if (bad(x, z) || r() < .05) cut(); else run.push([x, z]); }); cut(); });
  // 铁丝网在前一条战壕东边三十来米；掩体口的沙袋
  walk(LINES[0], 11, (x, z, a, i) => { const s = x - Math.sin(a) * -34, t = z + Math.cos(a) * -34; if (r() < .38 || bad(s, t)) return; S.put(s, t, a + (r() - .5) * .3, 6, 2, p => razor(p, 9, i)); }); for (const l of LINES) walk(l, 86, (x, z, a, i) => { if (!bad(x, z)) S.put(x + 3.6 * Math.sin(a), z - 3.6 * Math.cos(a), a, 4, 2, p => sandbags(p, [[-3, 0], [0, -.7], [3, 0]], 3, i + 9)); });
  // 残骸
  const put = (n: number, gap: number, f: (x: number, z: number, i: number) => void) => { const at: P[] = []; for (let i = 0, g = 0; i < n && g < n * 30; g++) { const l = LINES[g % 2], c = l[Math.floor(r() * l.length)], y0 = r() < .7, x = y0 ? c[0] + (r() - .5) * 1100 : 700 + r() * 2900, z = y0 ? c[1] + (r() - .5) * 700 : -2700 + r() * 4100; if (mudAt(x, z) < .5 || at.some(q => Math.hypot(q[0] - x, q[1] - z) < gap)) continue; at.push([x, z]); f(x, z, i++); } };
  put(46, 70, (x, z, i) => S.put(x, z, Math.PI * (.9 + r() * .4) * (i % 4 ? 1 : 0) + r() * .6, 9, 0, p => tank(p, { seed: i * 31 + 5, sink: .25 + (i % 4) * .22, off: i % 5 === 2 }))); put(22, 90, (x, z, i) => { const turn = r() * 2; S.put(x, z, r() * 6.28, 6, 1, p => ifv(p, { burn: true, seed: i + 4, quad: i % 2 > 0, turn })); }); put(24, 70, (x, z, i) => S.put(x, z, r() * 6.28, 5, 1, p => truck(p, { burn: true, load: i % 3 ? 'none' : 'crates', seed: i + 60 }))); put(18, 60, (x, z, i) => { const el = r() * .5; S.put(x, z, .2 + r() * .6, 6, 1, p => gun(p, { c: jig(LEGION, .9), seed: i, el })); });
  put(260, 12, (x, z, i) => S.put(x, z, 0, 6, 2, p => litter(p, 5.5, i))); for (const l of LINES) walk(l, 26, (x, z, _a, i) => S.put(x + (r() - .5) * 8, z + (r() - .5) * 8, 0, 6, 2, p => litter(p, 5, i + 900)));
  // 坠机的机翼插在泥里（推测）
  for (const [x, z, a] of [[2080, -420, .7], [2660, -1360, 2.2]]) S.put(x, z, a, 9, 1, p => { const m = p.f(); m.mat('metal', 'rust', jig(LEGION, 1.15), { wear: .9, seed: x & 255 }); face(m, [[-1.2, -.6, 0], [1.6, -.6, .2], [2.4, 6.4, 2.6], [.7, 6.8, 2.6]], [0, .3, -1]); face(m, [[-1.2, -.6, .2], [1.6, -.6, .4], [2.4, 6.4, 2.76], [.7, 6.8, 2.76]], [0, -.3, 1]); m.limb([[-6, .3, 1], [-2, .6, .4], [3.4, .5, -.8]], [.5, .85, .6], p.lod > 2 ? 14 : 7, true); });
  // 枯松林：每格几棵合成一件
  const G = 23; for (let j = Math.floor(-2200 / G); j * G < -380; j++) for (let i = Math.floor(-1700 / G); i * G < 900; i++) { const x = (i + .5) * G, z = (j + .5) * G, w = woodAt(x, z); if (w < .08) continue; const k = i * 7919 + j * 104729, q = rng(k), n = Math.round(w * 4.2 * (.5 + q())); if (!n) continue; const T3 = Array.from({ length: n }, () => [(q() - .5) * G * 1.06, (q() - .5) * G * 1.06, 9 + q() * 8]); S.put(x, z, 0, G * .8, 1, p => { p.m.frame(p.x, p.y, p.z); T3.forEach(([s, t, h], b) => pine(p.m, p.lod, s, p.gy(p.x + s, p.z + t) - p.y, t, h, (k & 65535) + b * 31)); }); }
  for (const [x, z, a] of [[690, -1010, 2.4], [742, -880, .6], [668, -1240, 4], [1015, -1490, 1.2]]) S.put(x, z, a, 2, 2, p => ghoul(p, x & 63));
  // 拾荒的人：三三两两，旁边放着麻袋和锹
  if (ch >= 200) put(30, 55, (x, z, i) => { for (let k = 0; k < 1 + i % 3; k++) S.put(x + k * 1.7, z + (k % 2) * 1.4, r() * 6.28, 1, 2, p => person(p, { seed: i * 17 + k, pose: k % 2 ? 'stand' : 'carry', kit: 'civ' })); S.put(x - 1.6, z + .8, r() * 6, 2, 2, p => { const m = p.f(); m.mat('plain', 'plaster', T.bag, { seed: i, wear: .8 }); m.limb([[0, 0, 0], [0, .35, 0], [.05, .7, 0]], [.34, .36, .1], 9, true); crate(m, .9, .2, .3, .3, .22, T.old, 0, i); m.mat('metal', 'rust', mx(MC.alloy, MC.rust, .4)); m.bar([-.6, 0, .4], [-.75, 1.1, .5], .035); }); });
});
