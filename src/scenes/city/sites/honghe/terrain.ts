// 红河镇的地面：平地照真实高程，几座垃圾山按 mound.ts 堆出来；材质和草木按沙化的程度写（45、250：没有高树，土壤板结）。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { clamp, mix, noise2, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { dem } from './dem.ts';
import { local, mineAt, type Mine, type Spot } from './mound.ts';
import { LOTS, MINES, bareAt, villageAt } from './plan.ts';

/** 手工场地里整平一些：保留大的坡度，去掉小坑 */
export const base = (x: number, z: number): number => dem(x, z) + noise2(x / 86, z / 86, 41) * .5 + noise2(x / 27, z / 27, 42) * .13;
const near = MINES.map(m => ({ m, R: Math.max(m.a, m.b) * 1.32 + 30 }));
/** 两种地面交界的地方权重先降下来，底色透出来，交界就不是一条硬边 */
const soft = (u: number, ...at: number[]) => .3 + .7 * smooth(0, .16, Math.min(...at.map(a => Math.abs(u - a))));
/** 落在哪座垃圾山上 */
export function moundAt(x: number, z: number, thick = 0): { m: Mine; q: Spot; s: number; t: number } | undefined { for (const { m, R } of near) { const dx = x - m.x, dz = z - m.z; if (dx * dx + dz * dz > R * R) continue; const [s, t] = local(m, x, z), q = mineAt(m, s, t, thick); if (q.h > .02 || q.cut) return { m, q, s, t }; } return; }
/** 山脚的海拔：整座山从这里往上算，山脚一圈顺着原来的地面 */
export const footY = (m: Mine) => dem(m.x, m.z);
export const plain = (x: number, z: number): number => { const k = moundAt(x, z), h = base(x, z); return k ? h + k.q.h : h; };
/** 矿场前院的脏地：坑口外面一大片，其余三面贴着山脚窄窄一圈 */
const skirtAt = (x: number, z: number): number => { let k = 0; for (const { m, R } of near) { const dx = x - m.x, dz = z - m.z; if (dx * dx + dz * dz > (R + 130) * (R + 130)) continue; const [s, t] = local(m, x, z), p = m.pits[0], f = Math.sign(p.t), q = Math.hypot(s / m.a, t / m.b), side = smooth(.35, .8, t * f / m.b) * (1 - smooth(p.a * .9, p.a * 2.6, Math.abs(s - p.s))); k = Math.max(k, (1 - smooth(.98, 1.1 + .42 * side, q)) * (.55 + .45 * side)); } return k; };
const RIM = LOTS.filter(q => !MINES.some(m => m.id === q.id)).map(q => ({ ...q, c: Math.cos(q.r), s: Math.sin(q.r), R: Math.hypot(q.a, q.b) + 40 }));
const inLot = (x: number, z: number): number => { let k = 0; for (const q of RIM) { const dx = x - q.x, dz = z - q.z; if (Math.abs(dx) > q.R || Math.abs(dz) > q.R) continue; k = Math.max(k, 1 - smooth(-4, 34, Math.max(Math.abs(dx * q.c + dz * q.s) - q.a, Math.abs(dz * q.c - dx * q.s) - q.b) + 9 * noise2(x / 21, z / 21, 43))); } return k; };
export function ground(x: number, z: number, g: Ground): void {
  g.water = -Infinity; const k = moundAt(x, z); let h = base(x, z); const bare = bareAt(x, z), n = wn(x, z, 210, 44), f = noise2(x / 38, z / 38, 45);
  // 流沙、硬土、碎石顺着西北风拉成长条，边缘被小尺度的噪声咬碎；枯草是让一半卫星底色透出来：grass_dry 其实是绿的，指定林地会长出树。权重压稳，不然会透出一片斑点
  const X = x * .82 + z * .57 + 70 * wn(x, z, 420, 48), Y = z * .82 - x * .57 + 46 * wn(x, z, 300, 49), e = .16 * f + .13 * noise2(x / 9, z / 9, 50), sand = wn(X, Y * 2.3, 1500, 46) + .42 * wn(X, Y * 3.1, 310, 51) + e, dry = n * .7 + .5 * wn(X, Y * 1.6, 620, 52) - .8 * e;
  g.veg = mix(.85, .02 + .1 * smooth(.05, .3, dry), bare); const hay = smooth(-.06, .1, dry - Math.min(.52, .1 + .5 * bare)); g.surfW = smooth(.1, .5, bare) * clamp(.93 + .14 * f) * (1 - .5 * hay); g.surf = hay > .5 ? Surf.Dirt : sand > .16 ? Surf.Sand : sand < -.34 ? Surf.Gravel : Surf.Dirt; g.surfW *= hay > .5 ? soft(hay, .5) : soft(hay, .5) * soft(sand, .16, -.34);
  const v = villageAt(x, z); if (v > .2) g.veg = Math.max(g.veg, .16 * v);
  if (k) { h += k.q.h; const old = k.m.look === 'old', m = noise2(x / 24, z / 24, 47); if (k.q.cut) { g.veg = old ? .22 + .3 * m : 0; const u2 = .4 * m + .6 * noise2(x / 8, z / 8, 53) + .5 * noise2(x / 3, z / 3, 59); g.surf = k.q.cut === 2 ? (u2 > .1 ? Surf.Dirt : Surf.Mud) : u2 > -.2 ? Surf.Rubble : Surf.Mud; g.surfW = old ? .5 : .95; } else { const u = smooth(0, 5, k.q.h); g.veg = mix(g.veg, clamp((old ? .5 : .14) + .5 * m), u); const u2 = .5 * m + .6 * noise2(x / 9, z / 9, 54) + .5 * noise2(x / 3.4, z / 3.4, 60); if (old) g.surfW *= .55; g.surf = u2 > .2 ? Surf.Dirt : u2 > -.3 ? Surf.Mud : Surf.Rubble; g.surfW = mix(g.surfW, .82, u); } }
  // 矿脚下一圈：碎料、灰渣和烂泥从坑口铺出来，越远越少，车道两边最厚
  if (!k || k.q.h < 3 && !k.q.cut) { const u = skirtAt(x, z); if (u > 0) { const n2 = .6 * noise2(x / 31, z / 31, 55) + .5 * noise2(x / 9, z / 9, 56), w = smooth(-.25, .2, u - .55 + n2 * .75); g.veg *= 1 - w; if (w > .04) { const v2 = noise2(x / 17, z / 17, 57) + .5 * noise2(x / 5, z / 5, 58); g.surf = v2 > .3 ? Surf.Dirt : v2 > -.2 ? Surf.Rubble : Surf.Mud; g.surfW = mix(.35, .88, w); } } }
  const l = inLot(x, z); if (l > 0) { g.veg *= 1 - l; if (!k) { g.surf = f > .3 ? Surf.Gravel : Surf.Dirt; g.surfW = mix(g.surfW, .8, l); } }
  g.h = h;
}
