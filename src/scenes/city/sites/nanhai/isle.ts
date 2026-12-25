// 南部海域的岛：给一圈岸线和几座山，得出沙滩、礁盘、海底、山脊、溪谷。巴威岛、沙洲岛、安乐岛共用；北岛自己那一份在 ../beidao/isle.ts，写法一样。
// 裂谷会话的正式地形到位以前用这里的；到位以后撤掉各岛的 isle 那一层，场地里仍按这里的岸线。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, noise2, smooth } from '../../../../shared/noise.ts';
import { Field, Path, curve, sdPoly, type P } from '../../poly.ts';
import { wn } from '../../site.ts';

export interface IsleSpec {
  id: string; site: string; /** 岸线控制点，绕一圈 */ rim: P[]; /** 山：中心、半径、高度 */ peaks: [number, number, number, number][]; seed: number;
  /** 岸线抖动的幅度，小岛小一些 */ wob: number; /** 照画好的线走、不抖的几片：中心、半径 */ calm: [number, number, number][];
  /** 平的低地：中心、半径；山脚收在外面 */ flats: [number, number, number][]; /** 离岸越远越高，到多高 */ rise: number;
  /** 港湾：没有礁盘、直接是深水。中心、半径、多深 */ bays: [number, number, number, number][]; /** 礁盘大约多宽 */ reef(x: number, z: number): number;
  /** 沙滩多宽；0 是石头岸 */ sand(x: number, z: number): number; /** 溪：从山上到海边的几个点 */ streams?: P[][]; /** 溪、河的半宽 */ wide?: number; /** 岸线场的格子 */ step: number;
}
export interface Isle {
  wide: number; COAST: P[]; box: [number, number, number, number]; /** 离岸线多少米，水里是负数 */ shore(x: number, z: number): number; hills(x: number, z: number): number; landH(x: number, z: number, d: number): number; bedH(x: number, z: number, d: number): number; h(x: number, z: number): number;
  /** 离溪水中线多远、水面多高 */ brook(x: number, z: number): { d: number; y: number } | undefined; /** 沙滩和石头岸：在岸边就写好 g 并返回 true */ beach(x: number, z: number, d: number, g: Ground): boolean; patch: TerrainPatch;
}
export function isleOf(o: IsleSpec): Isle {
  const COAST = curve(o.rim, o.step, true), xs = COAST.map(p => p[0]), zs = COAST.map(p => p[1]), M = 6400, X0 = Math.min(...xs), X1 = Math.max(...xs), Z0 = Math.min(...zs), Z1 = Math.max(...zs), k0 = o.seed, WD = o.wide ?? 5;
  const f = new Field(X0 - 2600, Z0 - 2600, X1 + 2600, Z1 + 2600, o.step * .8, (x, z) => -sdPoly(COAST, x, z)), fine = o.calm.map(([x, z, r]) => ({ x, z, r, f: new Field(x - r, z - r, x + r, z + r, 25, (x, z) => -sdPoly(COAST, x, z)) }));
  const still = (x: number, z: number): number => { let k = 0; for (const [cx, cz, r] of o.calm) k = Math.max(k, 1 - smooth(r * .72, r * 1.2, Math.hypot(x - cx, z - cz))); return k; };
  const shore = (x: number, z: number): number => { let d = 0; const c = fine.find(c => Math.abs(x - c.x) < c.r - 26 && Math.abs(z - c.z) < c.r - 26); if (c) d = c.f.at(x, z); else { /* 场以外按离场边的距离接着往外算，海底才能一直平缓地接回去 */ const X = clamp(x, X0 - 2500, X1 + 2500), Z = clamp(z, Z0 - 2500, Z1 + 2500); d = f.at(X, Z) - (X === x && Z === z ? 0 : Math.hypot(x - X, z - Z)); } const k = 1 - still(x, z), W = o.wob; return d + k * W * (wn(x, z, W * 6.4, 41 + k0) + .52 * wn(x, z, W * 2.4, 42 + k0)) + mix(3, W * .12, k) * wn(x, z, Math.max(90, W), 43 + k0); };
  /** 绕着一座山顶散开的山脊和冲沟 */
  const spur = (dx: number, dz: number, R: number, k: number): number => { const r = Math.hypot(dx, dz) || 1, c = dx / r, s = dz / r, q = r / R, a = 1 - 2 * Math.abs(noise2(c * 2.6 + k * 7.3 + q * .9, s * 2.6 + q * 1.3, 70 + k + k0)), b = 1 - 2 * Math.abs(noise2(c * 6.5 + k * 3.1 + q * 1.7, s * 6.5 - q * 1.1, 80 + k + k0)); return a * .62 + b * .38; };
  const hills = (x: number, z: number): number => {
    let h = 0; const w1 = o.wob * 2.2, w2 = o.wob * .6, wx = x + w1 * noise2(x / (w1 * 4.4), z / (w1 * 4.4), 61 + k0) + w2 * noise2(x / (w2 * 4.7), z / (w2 * 4.7), 67 + k0), wz = z + w1 * noise2(x / (w1 * 4.4), z / (w1 * 4.4), 62 + k0) + w2 * noise2(x / (w2 * 4.7), z / (w2 * 4.7), 68 + k0);
    o.peaks.forEach(([px, pz, R, H], k) => { const dx = wx - px, dz = wz - pz, d = Math.hypot(dx, dz) / R; if (d >= 1) return; const v = H * ((1 - d) ** 1.6 * (.72 + .5 * smooth(.04, .3, d) * spur(dx, dz, R, k)) + .1 * (1 - d) * smooth(1, .5, d)); h = Math.max(h, v) + .22 * Math.min(h, v); });
    if (h < 1) return h; const e = 1 - 2 * Math.abs(noise2(wx / 420, wz / 420, 71 + k0)), g = 1 - 2 * Math.abs(noise2(wx / 160, wz / 160, 72 + k0)); return h * (.86 + .19 * e + .08 * g);
  };
  const flat = (x: number, z: number): number => { let k = 0; for (const [cx, cz, r] of o.flats) k = Math.max(k, 1 - smooth(r * .8, r * 1.5, Math.hypot(x - cx, z - cz) + r * .16 * noise2(x / (r * .7), z / (r * .7), 63 + k0))); return k; };
  const landH = (x: number, z: number, d: number): number => { const low = 2 + 2.6 * smooth(26, 260, d) + o.rise * smooth(200, 2600, d) + 1.9 * noise2(x / 520, z / 520, 64 + k0) * smooth(150, 600, d); const k = smooth(0, 34, o.sand(x, z)), F = 1 - flat(x, z), bump = 11 * Math.max(0, .35 + noise2(x / 380, z / 380, 69 + k0) + .4 * noise2(x / 150, z / 150, 73 + k0)) * smooth(160, 700, d); return low * smooth(0, 40, d) + (hills(x, z) * mix(smooth(2, 260, d), smooth(80, 700, d), k) + bump) * F; };
  /** 海底：岸外一圈浅礁盘，礁缘发白，外面陡下去；港湾里没有礁，直接变深 */
  const bedH = (x: number, z: number, d: number): number => {
    const u = -d; let bay = 0, deep = 20; for (const [bx, bz, r, y] of o.bays) { const k = 1 - smooth(r * .7, r * 1.25, Math.hypot(x - bx, z - bz)); if (k > bay) { bay = k; deep = y; } }
    const r = Math.max(60, o.reef(x, z) * (1 + .7 * noise2(x / 1300, z / 1300, 65 + k0))), gap = 1.9 * smooth(.02, .42, noise2(x / 460, z / 460, 74 + k0)), lag = u < r ? -1 - 2.6 * Math.sin(Math.PI * Math.min(1, u / r)) - gap * smooth(r - 40, r + 20, u) + .7 * noise2(x / 130, z / 130, 66 + k0) : u < r + 60 ? -.7 - gap * smooth(r - 40, r + 20, u) - .5 * smooth(r, r + 60, u) : mix(-1.2 - gap, -30, smooth(r + 60, r + 460, u)) - 44 * smooth(r + 400, r + 2200, u), out = Math.min(-.02 * Math.min(u, 40), lag); if (bay <= 0) return out;
    return mix(out, u < 50 ? -.045 * u : mix(-2.25, -deep, smooth(50, 330, u)), bay);
  };
  /* 溪：沿线取地面高度，从上游往下只降不升 */ let BR: { path: Path }[] | undefined; const brooks = () => BR ??= (o.streams ?? []).map(l => { const p = curve(l, 40), v: number[] = []; let lo = 1e9; for (const q of p) { const d = shore(q[0], q[1]); lo = Math.min(lo, d > 0 ? landH(q[0], q[1], d) - 1.6 : 0); v.push(Math.max(-.6, lo)); } return { path: new Path([p], 220, v) }; });
  const brook = (x: number, z: number): { d: number; y: number } | undefined => { let best: { d: number; y: number } | undefined; if (o.streams) for (const b of brooks()) { const n = b.path.near(x, z); if (n && n.d < 220 && (!best || n.d < best.d)) best = { d: n.d, y: n.v }; } return best; };
  const h = (x: number, z: number): number => { const d = shore(x, z); if (d < 0) return bedH(x, z, d); let y = landH(x, z, d); const b = brook(x, z); if (b && b.d < 90) y = Math.min(y, mix(b.y - .7, Math.max(b.y, y), smooth(WD * .7, WD * 2 + 4 + Math.max(0, y - b.y) * 1.3, b.d))); return y; };
  const beach = (x: number, z: number, d: number, g: Ground): boolean => {
    const n = wn(x, z, 260, 25 + k0), m = wn(x, z, 60, 27 + k0), W = o.sand(x, z); if (W < 8) { if (d < 22 + 10 * n + 6 * m) { g.veg = 0; g.surf = Surf.Rock; g.surfW = .95; return true; } return false; }
    const w = W * (1 + .3 * n) + 5 * m; if (d < w) { g.veg = 0; g.surf = Surf.Sand; g.surfW = .98; return true; } if (d < w + 34) { g.veg = .6 * smooth(w, w + 30, d); g.surf = Surf.Sand; g.surfW = .1 + .7 * (1 - smooth(w, w + 34, d)); return true; } return false;
  };
  const box: [number, number, number, number] = [X0 - M, Z0 - M, X1 + M, Z1 + M], patch: TerrainPatch = { id: 'scenes:' + o.id + '-isle', siteKey: o.site, bounds: box, order: -1, apply(x, z, _ch, g) {
    const d = shore(x, z), k = 1 - smooth(1500, 6000, -d + 500 * wn(x, z, 2400, 23 + k0)); if (k <= 0) return; g.h = mix(g.h, h(x, z), k); g.water = -Infinity; if (d < 0) { g.veg = 0; if (d > -1400) { g.surf = Surf.Seabed; g.surfW = k; } return; }
    const b = brook(x, z); if (b && b.d < WD && b.y > .3) { g.water = b.y; g.veg = 0; g.surf = Surf.Gravel; g.surfW = .9; return; } if (beach(x, z, d, g)) return; g.veg = 1; g.surf = Surf.Auto; g.surfW = 0; if (b && b.d < WD + 9) { g.surf = Surf.Rock; g.surfW = .5 * (1 - smooth(WD, WD + 9, b.d)); }
  } };
  return { wide: WD, COAST, box, shore, hills, landH, bedH, h, brook, beach, patch };
}
