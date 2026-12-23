// 西洲：旧城、四新区、西洲湖和水坝、黎明城和工业区、企业航空基地、101 号营地、松林峪、青石县。规划见 plan.ts 和 docs/cloud/西洲-规划.md。
// 引擎里的楼、路、桥都按第 630 章的地面摆；湖水、土堤、坝后土地、铸造井随章节的变化写在 terrain.ts 的 patches 里。
import { clamp, smooth } from '../../../../shared/noise.ts';
import type { P } from '../../poly.ts';
import { cutBy, within, type Line, type Site, type SiteDef } from '../../site.ts';
import { build, ruinAt } from './build.ts';
import { blackLand } from './paint.ts';
import { places } from './places.ts';
import { CITY_LINES, LINES, LOTS, OLD, PORT, RAILS, SITE, T, TS, TS_LINES, Z, dense, wildness, zoneAt } from './plan.ts';
import { BOUNDS, REGION, base, creekAt, ground, groundY, lakeAt, patches, regionW, riverAt } from './terrain.ts';

/** 向外推开 m 米（只用于大致凸的多边形） */
const grow = (p: P[], m: number): P[] => { const c = [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length]; return p.map(([x, z]) => { const l = Math.hypot(x - c[0], z - c[1]) || 1; return [x + (x - c[0]) / l * m, z + (z - c[1]) / l * m]; }); };
/** 两头顺着原方向各延长 m 米，切得穿整个城区 */
const far = (p: P[], m: number): P[] => { const e = (a: P, b: P): P => { const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [a[0] + (a[0] - b[0]) / l * m, a[1] + (a[1] - b[1]) / l * m]; }; return [e(p[0], p[1]), ...p, e(p[p.length - 1], p[p.length - 2])]; };
const pl = (id: string) => LINES.find(l => l.id === id)!.pts;
const open = (): Site => ({
  center: [0, 0], weight: regionW, ground: (x, z, g) => ground(x, z, 630, g), plain: (x, z) => Math.abs(x - PORT[0]) < 270 && z > PORT[1] + 20 && z < PORT[1] + 280 ? groundY(x, z, 630) /* 河港的堆场是填平的，场内的路贴地走，不当成过河的桥 */ : base(x, z), lake: lakeAt, river: riverAt, creek: creekAt,
  region: grow(REGION, 500), lines: LINES, rail: RAILS,
  // 先圈出旧城，再用干道切；同一走向的旧路和新路只切一次，高架和堤上的路不切地
  split: () => [{ id: 'old', pts: grow(OLD, 480), hw: 2, cls: 5, closed: true } as Line, /* 环线要碰到边界才切得开：先用贯穿 TS 市的南北大街把东边剖开 */ { id: 'tsMain', pts: [[16900, -13800], ...pl('tsN'), ...pl('tsS').slice(1), [16700, 3200]], hw: 10, cls: 5, raw: true } as Line, { id: 'ts', pts: grow(TS, 330), hw: 2, cls: 5, closed: true } as Line, ...CITY_LINES, ...TS_LINES.filter(l => l.id !== 'tsN').map(l => ({ ...l, pts: far(l.pts, 900), raw: true })), ...['nport', 'dawnN', 'snakeroad', 'qew'].map(id => LINES.find(l => l.id === id)!)].reduce(cutBy, [{ p: grow(REGION, 500), e: REGION.map(() => 0) }]),
  zone: zoneAt, wild: wildness, ruin: ruinAt, height: (_x, _z, _b, r) => 9 + 12 * r(),
  dense(x, z) { const k = dense(x, z); return k > .5 ? 1 : clamp((.25 + 1.5 * k) / 1.1) * smooth(0, .12, k); },
  sizes: { [Z.Urban]: [4.6e5, 2.5e4], [Z.Industry]: [5e5, 5.6e4], [Z.Estate]: [4.6e5, 4.4e4], [Z.OldRes]: [4.6e5, 2.2e4], [Z.Village]: [6e5, 2.6e4], [Z.Place]: [4.6e5, 4.4e4] /* 场地占着的大街区照常切，场地以外的部分才有街坊 */ },
  lit: () => true /* 灯只装在有人的地方：每章的楼、路、构件自己说明 */, under: blackLand, build, places, place: within(LOTS.map(q => [q.id, q.p])),
});
const at = new Set<number>([...patches.flatMap(p => p.changesAt ?? []), ...places.flatMap(p => p.changesAt), ...[...LINES, ...RAILS].flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined), T.dawn]);
export const xizhou: SiteDef = { id: 'xizhou', siteKey: SITE, bounds: BOUNDS, top: 80, changesAt: [...at].sort((a, b) => a - b), patches, open };
