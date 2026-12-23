// 垃圾城的地面：照真实高程，城里踩实了，三座垃圾山按 honghe/mound.ts 堆出来，城外的草从墙根往外慢慢长回来。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, noise2, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { local, mineAt, type Mine, type Spot } from '../honghe/mound.ts';
import { dem } from './dem.ts';
import { labdem } from './labdem.ts';
import { LAB, LOTS, TIPS, bareAt, tipNear, wallAt, ward, weightAt } from './plan.ts';

export const base = (x: number, z: number): number => dem(x, z) + noise2(x / 90, z / 90, 41) * .35;
const near = TIPS.map(m => ({ m, R: Math.max(m.a, m.b) * 1.32 + 30 }));
export function tipAt(x: number, z: number, thick = 0): { m: Mine; q: Spot; s: number; t: number } | undefined { for (const { m, R } of near) { const dx = x - m.x, dz = z - m.z; if (dx * dx + dz * dz > R * R) continue; const [s, t] = local(m, x, z), q = mineAt(m, s, t, thick); if (q.h > .02 || q.cut) return { m, q, s, t }; } return; }
// ── 研究所小镇（390）：西侧有一处高坡，站在上面看得见楼顶 ──
export const labIn = (x: number, z: number): number => Math.sqrt(((x - LAB.x) / LAB.a) ** 2 + ((z - LAB.z) / LAB.b) ** 2);
export const isLab = (x: number, z: number) => x < -6700 && z < -4300;
/** 研究所西边的坡，比楼脚高 17 米（推测） */
const knoll = (x: number, z: number) => { const u = (x + 7756) / 62, v = (z + 5395) / 96, q = Math.sqrt(u * u + v * v) * (1 + .16 * noise2(x / 40, z / 40, 44)); return 17 * (1 - smooth(.22, 1.12, q)) + (q < 1.2 ? .8 * noise2(x / 13, z / 13, 45) * (1 - smooth(.7, 1.2, q)) : 0); };
export const labAt = (x: number, z: number): number => labdem(x, z) + knoll(x, z) + noise2(x / 60, z / 60, 42) * .4 + noise2(x / 17, z / 17, 43) * .12;
export const labWeight = (x: number, z: number): number => { const d = labIn(x, z); return d <= 1 ? 1 : 1 - smooth(0, 1, clamp((d - 1) / (LAB.k - 1) + .25 * noise2(x / 80, z / 80, 46) * Math.min(1, (d - 1) * 8) * Math.min(1, Math.max(0, LAB.k - d) * 8))); };

export const plain = (x: number, z: number): number => { if (isLab(x, z)) return labAt(x, z); const k = tipAt(x, z), h = base(x, z); return k ? h + k.q.h : h; };
export const weight = (x: number, z: number) => isLab(x, z) ? labWeight(x, z) : weightAt(x, z);
const inLot = (x: number, z: number): number => { let k = 0; for (const q of LOTS) { const c = Math.cos(q.r), s = Math.sin(q.r), dx = x - q.x, dz = z - q.z; if (Math.abs(dx) > q.a + q.b + 40 || Math.abs(dz) > q.a + q.b + 40) continue; k = Math.max(k, 1 - smooth(-4, 20, q.id === 'ring' ? Math.sqrt(dx * dx + dz * dz) - q.a : Math.max(Math.abs(dx * c + dz * s) - q.a, Math.abs(dz * c - dx * s) - q.b))); } return k; };
export function ground(x: number, z: number, g: Ground): void {
  g.water = -Infinity;
  if (isLab(x, z)) { const n = noise2(x / 42, z / 42, 47) + .5 * noise2(x / 11, z / 11, 48); g.h = labAt(x, z); g.veg = clamp(.55 + .5 * n, .05, 1) * smooth(.12, .5, labIn(x, z)); const w = smooth(-.05, -.75, n); g.surf = w > 0 ? Surf.Dirt : Surf.Auto; g.surfW = .5 * w; /* 只在稀疏处露出土来，权重连着变，地上才没有一块块的硬边 */ return; }
  const k = tipAt(x, z), b = bareAt(x, z), n = wn(x, z, 190, 49), f = noise2(x / 34, z / 34, 50) + .5 * noise2(x / 9, z / 9, 51); let h = base(x, z);
  // 城里：踩实的土，混着碎砖和煤渣；城外：越远草越多
  g.veg = clamp(1 - b * 1.05 + .3 * n * (1 - b)); g.surfW = smooth(.08, .6, b) * clamp(.86 + .1 * f); g.surf = n + .5 * f > .5 ? Surf.Gravel : n + .5 * f < -.62 ? Surf.Mud : Surf.Dirt;
  if (x < -1350 && z < -1000 && wallAt(x, z) < -30 && ward(x, z) === 'garden') { g.veg = .22; g.surf = Surf.Dirt; g.surfW = .7; }
  if (k) { h += k.q.h; const u = smooth(0, 5, k.q.h), v = .5 * noise2(x / 24, z / 24, 52) + .6 * f; g.veg = 0; g.surf = k.q.cut === 2 ? Surf.Dirt : v > .3 ? Surf.Dirt : v > -.25 ? Surf.Rubble : Surf.Mud; g.surfW = mix(g.surfW, .92, u); }
  else { const u = tipNear(x, z); if (u > 0) { const w = smooth(-.2, .3, u - .3 + .4 * f); g.veg *= 1 - w; if (w > .05) { g.surf = f > .3 ? Surf.Dirt : f > -.2 ? Surf.Rubble : Surf.Mud; g.surfW = mix(g.surfW, .88, w); } } }
  const l = inLot(x, z); if (l > 0) { g.veg *= 1 - l; g.surf = f > .4 ? Surf.Gravel : Surf.Dirt; g.surfW = mix(g.surfW, .85, l); }
  g.h = h;
}
export const patches: TerrainPatch[] = [];
