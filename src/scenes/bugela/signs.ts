// 招牌：灯箱底板加图片，图是真字体排的版（city/posters.ts）。只有招牌本身发光，颜色取自共享色表（冷白、暖黄、警示红）和布格拉的点缀色。
import { CUSTOM } from '../city/mass.ts';
import type { Mesh } from '../city/mesh.ts';
import { enc, hexRGB, mx, C as MC } from '../city/pal.ts';
import type { RGB } from '../city/city.ts';
import type { Item } from '../city/kit.ts';
import { BLADES, ICONS, ROWS, corners } from '../city/posters.ts';
import { EMIT, LOOK, MAT, lin } from '../../shared/style.ts';

/** 会发彩色光的构件：每盏 [x, 离地高, z, 发光面积×亮度, 红, 绿, 蓝]（颜色是线性值） */
export type Neon = Item & { glow: number[] };
/** 建筑色是编码过的 sRGB，光要用线性值 */
export const lin3 = (c: readonly number[]): [number, number, number] => [c[0] ** 2.2, c[1] ** 2.2, c[2] ** 2.2];
/** 虚构的店名，决定招牌多长、用哪张图 */
export const WORDS = ['KORRA', 'NEVA-9', 'HUOSHI', 'BUGLA', 'ZETAN', 'MIRO', 'ORBEX', 'TAVU', 'SOLIN', 'YUKO', 'DRAXA', 'VANTI', 'PEKO', 'LUMAR', 'GRIDA', 'XENTO'];
/** 灯色：红蓝交错为主（549 章，转述），掺一点冷白、暖白和势力点缀色。蓝取自避难所蓝，提到灯管的亮度 */
const tube = (c: RGB): RGB => { const k = 1 / Math.max(...c); return [c[0] * k, c[1] * k, c[2] * k]; };
export const GLOW: RGB[] = [enc(EMIT.alarm), enc(tube(lin(MAT.vaultBlue))), enc(EMIT.alarm), enc(tube(lin(MAT.vaultBlue))), enc(EMIT.tech), enc(EMIT.life), mx(hexRGB(LOOK.bugela.trim), MC.ceramic, .1)];
/** 楼顶航空障碍灯 */
export const BEACON = enc(EMIT.alarm);
/** 贴一张图：中心 (s, y)，朝 d·t 一侧，字永远是正的。c 只决定它照在街上的光色 */
export function image(m: Mesh, uv: number[][], s: number, y: number, t: number, w: number, h: number, c: RGB, lit: number, seed: number, d = 1) { m.mat('post', 'concrete', c, { lit, green: 0, soot: 0, seed }); const a = s - d * w / 2, b = s + d * w / 2; m.quad([[a, y - h / 2, t], [b, y - h / 2, t], [b, y + h / 2, t], [a, y + h / 2, t]], [0, 0, d], uv); }
const code = (word: string, seed: number) => [...word].reduce((p, c) => p * 31 + c.charCodeAt(0) >>> 0, 7 + seed * 131);
/** 竖排灯箱：底板加正反两面的图，底边在 (s, y0, t)。w 是字宽，字数只影响原来的长度，图固定是 1:4 */
export function blade(m: Mesh, s: number, y0: number, t: number, word: string, w: number, col: RGB, lit: number, seed: number, lod: number) {
  const H0 = word.length * w * 1.35 + w * .5, H = Math.min(H0, w * 6.4), W = H / 4, y = y0 + H0 - H; m.mat('metal', 'concrete', mx(MC.graphite, MC.alloy, .2), { seed, wear: .5 }); m.box(s, y, t, W / 2 + .12, y + H, .2, { bottom: true });
  const uv = corners(BLADES[code(word, seed) % BLADES.length]); for (const d of [1, -1]) image(m, uv, s, y + H / 2, t + d * .23, W, H - .16, col, lit, seed, d); if (lod < 2) return; m.mat('plain', 'rust', MC.graphite, { wear: .6 }); for (const e of [.15, .85]) m.bar([s - W / 2, y + H * e, t], [s - w * .7 - 1.6, y + H * e, t], .12);
}
/** 横排招牌：图是 4:1，底边在 (s, y0, t)。toll：固定用“收费”那张 */
export function row(m: Mesh, s: number, y0: number, t: number, word: string, w: number, col: RGB, lit: number, seed: number, _lod: number, toll = false) {
  const L = word.length * w * 1.05 + w * .4, h = Math.min(w * 1.5, L / 3.4), W = Math.min(L, h * 4.4); m.mat('metal', 'concrete', mx(MC.graphite, MC.alloy, .15), { seed, wear: .5 }); m.box(s, y0, t, W / 2 + .1, y0 + h, .18, { bottom: true }); image(m, corners(ROWS[toll ? 0 : 1 + code(word, seed) % (ROWS.length - 1)]), s, y0 + h / 2, t + .21, W, h - .1, col, lit, seed);
}

/** 沿街楼上的竖招牌 */
CUSTOM.neon = (m, b, y0, lod) => { const word = WORDS[b.seed % WORDS.length], w = Math.min(b.a * 1.7, (b.h - .5) / (word.length * 1.35 + .5)), H = word.length * w * 1.35 + w * .5; m.frame(b.x, y0, b.z, b.ux, b.uz); blade(m, 0, 3.6 + (b.h - H) * .5, 0, word, w, b.tint, b.lit * 2.2, b.seed, lod); };
/** 方招牌，边长 w，中心在 (s, y, t)，朝 +t：kind 0 义肢，1 药片胶囊，2 梦境头罩（549 章提到的三种店，图案是虚构的）；有一半换成单字招牌 */
export function icon(m: Mesh, kind: number, s: number, y: number, t: number, w: number, col: RGB, lit: number, seed: number, _lod: number) {
  m.mat('metal', 'concrete', mx(MC.graphite, MC.alloy, .1), { seed, wear: .5 }); m.box(s, y - w * .54, t - .14, w * .54, y + w * .54, .12, { bottom: true }); image(m, corners(ICONS[seed & 1 ? kind : 3 + seed % 13]), s, y, t, w, w, col, lit, seed);
}
