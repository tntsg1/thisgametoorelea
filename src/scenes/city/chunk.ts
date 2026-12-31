// 分块生成（Worker）。八级边长，每级分成 2×2；细节分五档：-1 只用实例方块、0 远景（巨楼用网格，矮楼用方块）、1 中景、2 近景、3 街道。每级都从同一份建筑记录出发。
import { reaches } from './reach.ts';
import type { LampSet, Tasks } from '../../../contracts/world.ts';
import { M, type Bld } from './city.ts';
import { BoxSet, boxy, type Boxes } from './boxes.ts';
import { Mesh, buffers, type Geo, type Shell } from './mesh.ts';
import { build } from './mass.ts';
import { kindOf, link } from './mega.ts';
import { greenery, roadsMesh, slab, type Occ } from './roads.ts';
import type { Built } from './kit.ts';
import { bbox, hitBox, type Box } from './poly.ts';
import { sweep } from './mem.ts';
import { Recs, blank } from './recs.ts';
import { skirt, yard } from './yard.ts';
import { town } from './town.ts';
import { lightSet } from './lights.ts';

export const SIZE = [16384, 8192, 4096, 2048, 1024, 512, 256, 128], LOD = [-1, 0, 0, 1, 1, 2, 3, 3];
/** 离地块多近（米）时换成下一级 */
export const NEAR = [14000, 6800, 3100, 1250, 850, 250, 150];
/** 第 6 级（150–250 米外）的楼、路、大件用街道级细节，小件用近景那档的简化样子：自行车、晾衣绳、摊上的货在这个距离不到三个像素，一块地却要多出十来万个三角形。第 5 级（250–850 米）的日常杂物再简一档 */
const itemLod = (level: number, it: { r: number; min: number; small?: boolean }) => level === 6 && (it.small || it.r < 15) ? Math.max(2, it.min) : level === 5 && it.small ? 1.5 : LOD[level];
export interface ChunkReq { /** 场地 id，不写是清泉市 */ site?: string; lv: number; i: number; j: number; ch: number }
/** 投影用的外轮廓：细节 1 单独生成；细节 0 借用主网格里楼的那一段（cast 为索引数）；细节 2、3 直接用主网格 */
export interface ChunkRes { y: number; /** 高处还有店铺和人的，最高到离 y 多少米：空中街 */ hi?: number; geo?: Geo; leaf?: Geo; sh?: Shell; box?: Boxes; /** 方块的 [高度, 实例数]，矩阵交给显卡后还要用 */ cutBox?: [number, number][]; cast?: number; r: number; top: number; /** 会让这一块变样的章号 */ at: number[]; /** 细节 0：按高度从高到低排好，[高度, 索引数] */ cut?: [number, number][]; /** 见 Geo.part，数组交给显卡后还要用 */ part?: number[]; /** 可以挡住身后区块的实心楼：x、z、半径、楼顶海拔，已按保守值收小 */ occ?: Float32Array; /** 最远一级：矮楼夜里的窗光，x、y、z、强度 */ lamps?: Float32Array; /** 会照亮周围的灯，见 lights.ts */ lights?: LampSet; n: number; ms: number }

/** 楼脚标高：取四角和中心的最低处，墙体再向下埋 2.5 米 */
type Y = (x: number, z: number) => number;
const foot = (groundY: Y) => (b: Bld) => { const p = b.ux * b.a, q = b.uz * b.a, s = -b.uz * b.b, t = b.ux * b.b; return b.y ?? Math.min(groundY(b.x, b.z), groundY(b.x + p + s, b.z + q + t), groundY(b.x - p - s, b.z - q - t), groundY(b.x + p - s, b.z + q - t), groundY(b.x - p + s, b.z - q + t)); };
class Grid implements Occ { private m = new Map<number, Bld[]>(); constructor(bs: Bld[]) { for (const b of bs) { const R = Math.hypot(b.a, b.b); for (let i = Math.floor((b.x - R) / 40); i <= (b.x + R) / 40; i++) for (let j = Math.floor((b.z - R) / 40); j <= (b.z + R) / 40; j++) { const k = i * 8192 + j; let q = this.m.get(k); if (!q) this.m.set(k, q = []); q.push(b); } } }
  hit(x: number, z: number, r: number) { for (const b of this.m.get(Math.floor(x / 40) * 8192 + Math.floor(z / 40)) ?? []) { const dx = x - b.x, dz = z - b.z; if (Math.abs(dx * b.ux + dz * b.uz) < b.a + r && Math.abs(-dx * b.uz + dz * b.ux) < b.b + r) return true; } return false; } }

export function chunk({ site = 'qingquan', lv: level, i, j, ch }: ChunkReq): ChunkRes {
  sweep(); const t0 = performance.now(), T = town(site, ch).at(ch), { places, weight: regionW, rail = [] } = T.s, groundY = T.y, footY = foot(groundY), S = SIZE[level], lv = LOD[level], b: Box = { x0: i * S, z0: j * S, x1: (i + 1) * S, z1: (j + 1) * S }, cx = b.x0 + S / 2, cz = b.z0 + S / 2, cy = groundY(cx, cz), cs = T.cellsIn(b), at = new Set<number>(T.def.past ? [T.def.past.until] : []), here = (q: { x: number; z: number }) => q.x >= b.x0 && q.x < b.x1 && q.z >= b.z0 && q.z < b.z1;
  const live = (q: Bld) => { if (q.from) at.add(q.from); if (q.to) at.add(q.to); return (q.from === undefined || ch >= q.from) && (q.to === undefined || ch < q.to); }, P = places.filter(p => hitBox(p.b, b, 60) || reaches(site, p.id, b)); for (const p of P) for (const c of p.changesAt) at.add(c);
  const eras = P.map(p => p.era(ch)), its = (e: Built) => e.within?.(b, lv) ?? e.items; let count = 0, hive = false; const [dead, gone] = T.s.hiveEnd ?? [640, 660]; for (const c of T.s.gloom ?? []) at.add(c); if (T.s.scorch) at.add(T.s.scorch.from).add(T.s.scorch.to);
  const turn = T.s.turn && hitBox(T.s.turn.b, b) ? T.s.turn : undefined; if (turn) at.add(turn.from);
  /** 逐栋取这一块里的楼。第 0 级一次要扫过几百格，每格的楼算出来、用完就丢，不留在内存里 */
  const each = function* (one?: Bld): Generator<Bld> { const out = (q: Bld) => { count++; if (q.hive > .02) hive = true; if (ch >= gone) q.hive = 0; else if (ch >= dead) q.hive *= .5 /* 母巢死了，墙上的肉膜缩回楼脚 */; if (turn && ch >= turn.from && here(q)) turn.run(q); return q; }; for (const c of cs) for (const q of T.scan(c, b, level > 0, one)) if (live(q) && regionW(q.x, q.z) >= 1) yield out(q); for (const e of eras) for (const q of e.recs.in(b, one)) if (live(q)) yield out(q); };
  let cast: number | undefined; const sh = lv === 1 ? new Mesh(cx, cz, cy, true) : undefined, m = new Mesh(cx, cz, cy), lf = lv > 1 ? new Mesh(cx, cz, cy) : undefined, box = { ...b }; m.far = level < 6; m.mid = level === 6; m.snag = T.dead; m.burnt = T.burnt; if (lf) { lf.snag = T.dead; lf.burnt = T.burnt; } m.leaves = lf; let cut: [number, number][] | undefined;
  const bridges = () => { for (const c of cs) for (const l of T.links(c)) if (here({ x: (l.p[0] + l.q[0]) / 2, z: (l.p[1] + l.q[1]) / 2 }) && regionW(l.p[0], l.p[1]) >= 1) link(m, ch >= gone ? { ...l, hive: 0 } : l, footY(l.a), footY(l.b), lv); };
  const glim = (q: Bld) => q.h * q.keep <= 58 && q.lit > .02 && !q.fallen, la: number[] = [], lamp = (q: Bld) => { const H = q.h * q.keep; if (glim(q)) la.push(q.x - cx, footY(q) + H * .7 - cy, q.z - cz, Math.min(q.lit * (q.a + q.b) * H * .05, 14) * (.008 + .11 * ((q.seed >>> 3) % 97 / 97) ** 3)); };
  // 中景、近景的楼直接留在手里；远景只收方块，手里只留要做成网格的巨楼和断楼
  let bs: Bld[] = [], box8: Boxes | undefined; const tall = new Recs([]); if (lv < 1) { const bx = new BoxSet(footY, cx, cy, cz, lv < 0, lv < 0 ? glim : undefined); for (const q of each(blank())) { bx.add(q); if (lv < 0) { lamp(q); if (/^[qd]_/.test(q.tag ?? '')) tall.push(q); /* 清泉市新城的楼形状特别，再远也画网格，只是粗一半 */ } else if (!boxy(q) && q.h * q.keep > 30 && !q.fallen) tall.push(q); } box8 = bx.done(); } else bs = [...each()];
  if (hive) { at.add(dead); at.add(gone); }
  if (lv < 0) { for (let k = 0; k < tall.n; k++) { const q = tall.at(k); build(m, q, footY(q), -1, true); } for (const e of eras) for (const it of its(e)) if (it.min === 0 && here(it)) it.build(m, groundY(it.x, it.z), 0, groundY); }
  else if (lv === 0) { // 网格只收巨楼和形状特别的楼，按高度排序；离得越远只画越高的那一段
    const H = Float64Array.from({ length: tall.n }, () => 0), o1 = blank(); for (let k = 0; k < tall.n; k++) { tall.read(k, o1); H[k] = o1.h * o1.keep; } const ord = Array.from(H, (_, k) => k).sort((p, q) => H[q] - H[p]); cut = []; for (const e of eras) for (const it of its(e)) if (it.min === 0 && here(it)) it.build(m, groundY(it.x, it.z), 0, groundY); cut.push([1e4, m.ni]); let next = 1e9; for (const k of ord) { const q = tall.at(k), h = H[k]; if (h < next) { cut.push([h, m.ni]); next = h * .9; } build(m, q, footY(q), 0, level === 1 || q.h < 280); } bridges(); cast = m.ni; cut.push([30, m.ni]); roadsMesh(T, m, undefined, box, 0, [], ch); cut.push([26, m.ni]);
  } else {
    for (const q of bs) if (level > 3 || q.tag !== 'slum' || q.h > 4 || q.seed % 2) build(m, q, footY(q), level === 6 ? 2.5 : lv); /* 4 公里外一间窝棚只有一两个像素，画一半 */ bridges(); if (sh) { for (const q of bs) if (level > 3 || q.h * q.keep > 12) build(sh, q, footY(q), 0, true); for (const e of eras) for (const it of its(e)) if (it.min === 0 && here(it)) it.build(sh, groundY(it.x, it.z), 0, groundY); roadsMesh(T, sh, undefined, box, 0, [], ch); } for (const e of eras) for (const it of its(e)) if (here(it) && lv >= it.min && lv <= (it.max ?? 3)) it.build(m, groundY(it.x, it.z), itemLod(level, it), groundY, lf);
    /** 菌毯盖满的街坊：台地、草木、院子里的杂物都埋在肉膜底下，不画 */ const coat = (x: number, z: number) => ch < gone && T.carpet(x, z) > .5, bl = cs.flatMap(c => T.blocks(c, b)), occ = new Grid(bs), sts = lv > 1 ? [...cs.flatMap(c => T.streets(c, b, 14)), ...T.mainRoads(b, 14), ...eras.flatMap(e => e.near(b, 14))].filter(s => hitBox(bbox(s.p), b, s.hw + 14)).map(s => T.worn(s, ch)) : []; if (T.s.pave) for (const q of bl) at.add(T.s.pave(q.c[0], q.c[1])); /* 多取外面 14 米：路口可能正好在区块边上，要知道旁边有哪些路 */ for (const s of sts) { if (s.from) at.add(s.from); if (s.to) at.add(s.to); }
    if (lv > 1) for (const q of bl) if (q.c[0] >= b.x0 && q.c[0] < b.x1 && q.c[1] >= b.z0 && q.c[1] < b.z1 && !T.raw(q.c[0], q.c[1], ch) && !coat(q.c[0], q.c[1])) slab(T, m, q, lv); roadsMesh(T, m, lf, box, lv, sts, ch); for (const q of bl) if (!T.s.solid?.(q.c[0], q.c[1]) && !coat(q.c[0], q.c[1])) greenery(T, m, lf, q, box, lv, occ, level === 3);
    let around: Grid | undefined; const hit = (x: number, z: number, r: number): boolean => (around ??= new Grid(cs.flatMap(c => [...T.records(c).in({ x0: b.x0 - 110, z0: b.z0 - 110, x1: b.x1 + 110, z1: b.z1 + 110 })]))).hit(x, z, r); // 隔壁区块的楼也会伸进来
    if (lv > 1) { for (const q of bs) if (!T.s.place(q.x, q.z, 0) && here(q) && !T.s.solid?.(q.x, q.z) && !coat(q.x, q.z)) skirt(T, m, lf, q, lv, T.s.wild(q.x, q.z), (x, z, r) => occ.hit(x, z, r)); for (const q of bl) { if (T.s.yards !== false && !T.s.neat && !T.s.solid?.(q.c[0], q.c[1]) && !coat(q.c[0], q.c[1])) yard(T, m, lf, q, box, lv, occ); T.s.fringe?.(m, q, groundY, level === 6 ? 2.5 : lv, here, bl, hit); } }
  }
  if (cs.length) for (const l of rail) if (l.from) at.add(l.from); let { r, top } = m.reach();
  if (box8) { const f = new Float32Array(box8.tex.buffer); for (let i = 0, k = 4; i < box8.n; i++, k += 12) { const x = f[k], z = f[k + 2], y = f[k + 1] + f[k + 3]; if (y > top) top = y; r = Math.max(r, x * x + z * z + Math.max(y * y, f[k + 1] ** 2)); } }
  r = Math.sqrt(r); const oc: number[] = []; if (lv > 0) for (const q of bs) { const k = q.m === M.Mega || q.m === M.Tower && q.h > 150 ? kindOf(q) : -1, H = q.h * (q.keep < 1 ? q.keep * .6 : 1); if (q.fallen || q.lean > .01 || H < 24 || q.m === M.Frame || q.m === M.Custom || q.m === M.Rubble || q.m === M.Chimney || k === 1 || k === 2 || k === 4 || k === 5) continue; oc.push(q.x, q.z, Math.min(q.a, q.b) * (k < 0 ? .94 : .6), footY(q) + H * (k < 0 ? .96 : .72)); }
  // 一个网格交出成品就归还它的工作页，再做下一个
  const ni = m.ni, geo = ni ? m.done(level > 4, lv > 0) : undefined, lights = lv > 0 ? lightSet(m.lamps, bs, footY, cx, cy, cz, lv === 1 ? [...cs.flatMap(c => T.streets(c, b)), ...T.mainRoads(b), ...eras.flatMap(e => e.streets)].filter(s => live(s as never) && hitBox(bbox(s.p), b, s.hw)) : [], here, groundY, !!T.s.webs) : undefined; m.free(); const leaf = lf?.ni ? lf.done() : undefined; lf?.free(); const out = sh?.ni ? sh.outline() : undefined; sh?.free(); tall.free();
  let hi = bs.reduce((v, q) => q.tag?.startsWith('s_') ? Math.max(v, q.y! + q.h - cy) : v, 0); for (const e of eras) for (const it of its(e)) if (it.hi && it.hi > hi && here(it)) hi = it.hi; return { y: cy, hi: hi || undefined, geo, leaf, sh: out, box: box8, cast: cast ?? ni, r: r + 1, top, at: [...at], cut, occ: oc.length ? new Float32Array(oc) : undefined, lamps: la.length ? new Float32Array(la) : undefined, lights, n: lv < 0 ? count : lv ? bs.length : tall.n, ms: performance.now() - t0 };
}

export const cityTasks: Tasks = {
  /** 先把一处场地的布局排好留着，镜头到了就能直接用。i 是第几处，返回一共几处；i 小于 0 只切路网 */
  'scenes:plan'({ site, i, ch }: { site: string; i: number; ch: number }) { sweep(); const T = town(site, ch), P = T.s.places; if (i < 0) { T.cells(); return [P.map(p => [p.id, p.b.x0, p.b.z0, p.b.x1, p.b.z1]), []]; } P[i]?.era(ch); return [0, []]; },
  'scenes:chunk'(q: ChunkReq) { const r = chunk(q); return [r, [...(r.geo ? buffers(r.geo) : []), ...(r.leaf ? buffers(r.leaf) : []), ...(r.sh ? buffers(r.sh) : []), ...(r.box ? buffers(r.box) : []), ...(r.occ ? [r.occ.buffer as ArrayBuffer] : []), ...(r.lamps ? [r.lamps.buffer as ArrayBuffer] : []), ...(r.lights ? [r.lights.p.buffer, r.lights.c.buffer, r.lights.o.buffer] as ArrayBuffer[] : [])]]; },
  /** 解码并缩放一张贴图；叶片拼成枝叶簇 */
  async 'scenes:tex'({ buf, cut, size }: { buf: ArrayBuffer; cut: string; size: number }) {
    const im = await createImageBitmap(new Blob([buf])), cv = new OffscreenCanvas(size, size), g = cv.getContext('2d', { willReadFrequently: true })!; g.imageSmoothingQuality = 'high'; if (!cut) g.drawImage(im, 0, 0, size, size);
    else if (cut === 'foliage') { let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let k = 0; k < 46; k++) { const c = Math.floor(r() * 9), w = im.width / 9.6; g.save(); g.translate(size * (.5 + (r() - .5) * .55), size); g.rotate((r() - .5) * .95); const h = size * (.5 + r() * .5); g.drawImage(im, im.width * .025 + c * w * 1.03, 0, w, im.height * .92, -size * .035, -h, size * .07, h); g.restore(); } }
    else { let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647, cols = 3, rows = cut === 'leaf_a' ? 3 : 2, cw = im.width / cols, chh = im.height / rows; /* 先定十来根小枝的位置，叶子围着小枝长，边缘才有疏密 */ const tw = Array.from({ length: 15 }, () => { const a = r() * 6.283, q = Math.sqrt(r()) * size * .33; return [Math.cos(a) * q, Math.sin(a) * q]; }), N = 270; for (let k = 0; k < N; k++) { const t = tw[k % 15], b = r() * 6.283, e = Math.sqrt(r()) * size * .125, X = t[0] + Math.cos(b) * e, Y = t[1] + Math.sin(b) * e, a = Math.atan2(Y, X), w = size * (.082 + r() * .042); g.save(); g.translate(size / 2 + X, size / 2 + Y); g.rotate(a + 1.57 + (r() - .5) * 1.6); g.filter = `brightness(${(.62 + .5 * k / N).toFixed(2)})`; g.drawImage(im, Math.floor(r() * cols) * cw, Math.floor(r() * rows) * chh, cw, chh, -w / 2, -w / 2, w, w * chh / cw); g.restore(); } }
    const px = new Uint8Array(g.getImageData(0, 0, size, size).data.buffer); let avg: number[] | undefined;
    if (cut) { const s = [0, 0, 0]; let n = 0; for (let k = 0; k < px.length; k += 4) if (px[k + 3] > 128) { n++; for (let c = 0; c < 3; c++) s[c] += px[k + c]; } for (let c = 0; c < 3; c++) s[c] /= n; for (let k = 0; k < px.length; k += 4) if (px[k + 3] < 40) for (let c = 0; c < 3; c++) px[k + c] = s[c]; avg = s.map(v => (v / 255) ** 2.2); }
    im.close(); return [{ px, avg }, [px.buffer as ArrayBuffer]];
  },
};
