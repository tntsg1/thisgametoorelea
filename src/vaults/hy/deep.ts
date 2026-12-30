// 海涯行省地下剖面的公用规格：把一张楼层表换成剖面系统用的 Spec。只放数据和算式，主线程和 Worker 都会用到。几何写法见 frame.ts。
import type { Bench, Dig } from '../rock.ts';
import type { Region } from '../bake.ts';
import type { Frame, Level, Room, Solid, Spec } from '../spec.ts';

/** 一层。y 是地面相对入口地面的高度，h 是净高，A、B 是半长、半宽 */
export interface Storey {
  tag: string; name: string; y: number; /** 真实深度，见 Level.deep */ deep?: number; h: number; A: number; B: number; about: string; rooms: Room[];
  /** 全貌里留到 z 等于多少 */ step: number; /** 顶棚以上留到多少，不给就跟上一层；最上面一层不给就整个揭掉 */ up?: number;
  /** 光照范围；不给就按 A、B 罩住整层。x0、z0 是西北角，y 是离这一层地面多高 */ zones?: { x0: number; z0: number; w: number; d: number; h?: number; y?: number; n?: number; cv?: number; /** 光照体竖向分几格，几百米高的一层用 */ vy?: number; /** 见 bake.ts */ loop?: boolean }[];
  /** 环境光 */ amb?: number; /** 光照图长边的格数、光照体的格距 */ n?: number; cv?: number;
  /** 单看这一层的取景 */ look: Partial<Frame> & { d: number };
  /** 开挖的范围，不给就按 A、B 各让出几米 */ pit?: [number, number, number, number];
  say?: string; /** 坑底比这一层地面低多少，默认 2.1 */ base?: number; open?: number; era?: [number, number]; lit?: [number, number][];
  /** 单独看这一层也从侧面竖着剖 */ side?: boolean; /** 天幕、城市和窗里的灯，见 Level */ sky?: Level['sky']; city?: Level['city']; lamps?: Level['lamps']; dusk?: Level['dusk'];
}
export interface Deep {
  id: string; anchor: string; at?: Spec['at']; when?: number; title: string; sub: string; note: string; /** 入口相对避难所中心的位置 */ entry: [number, number]; turn?: number; since?: number;
  floors: Storey[]; look: Frame; /** 全貌的开挖范围 [x0, z0, x1, z1] */ pit: [number, number, number, number]; reach: number; /** 坑口上方清空到多高，上面有高楼时写 */ over?: number; /** 剖面前面的建筑整个让开，不挡镜头 */ front?: boolean; /** 坑底有多深，默认比最低一层低两米 */ bed?: number; /** 已经画完几层：没画的先不登记 */ done?: number; bench?: Bench[]; dig?: Partial<Dig>; /** 自动打开剖面的距离 */ auto?: [number, number];
  within(tag: string, x: number, y: number, z: number): boolean; solids?: Solid[]; hidden?: string[]; tall?: string[]; core?: string[]; big?: number; ruin?: number; label?: Record<string, [number, number]>; see?: Record<string, string[]>; under?: Record<string, string[]>;
}
/** 火炬教会在用的年月；联盟打下来以后（20 号是第 793 章，182 号是第 789 章）灯半亮 */
export const eras = (taken: number) => ({ TORCH: [-1e9, taken - 1] as [number, number], ALLY: [taken, 1e9] as [number, number], LIT: [[-1e9, 630], [taken, taken + 7]] as [number, number][] });

export function deep(o: Deep): Spec {
  const fs = o.floors.slice(0, o.done), bed = o.bed ?? Math.min(...fs.map(f => f.y)) - 2.1, idx = (m?: Record<string, string[]>) => m && Object.fromEntries(fs.flatMap((f, i) => m[f.tag] ? [[i + 1, m[f.tag].map(t => fs.findIndex(q => q.tag === t) + 1)]] : [])), by = <T>(g: (f: Storey) => T) => Object.fromEntries(fs.map((f, i) => [i + 1, g(f)])) as Record<number, T>;
  const levels: Level[] = fs.map((f, i) => ({ k: i + 1, y: f.y, h: f.h, r: f.A, tag: f.tag, name: f.name, open: f.open ?? -1e9, on: [1, 1], dado: [0, 0, 0, 0], say: f.say ?? `入口下面 ${Math.round(-f.y)} 米（推测）`, ...f.deep && { deep: f.deep }, ...f.side && { side: true }, ...f.lit && { lit: f.lit }, ...f.era && { era: f.era }, ...f.sky && { sky: f.sky }, ...f.city && { city: f.city }, ...f.lamps && { lamps: f.lamps }, ...f.dusk && { dusk: f.dusk } }));
  const regions: Region[] = fs.flatMap((f, i) => { const v = f.amb ?? .034, amb: [number, number, number] = [v * .97, v, v * 1.04]; return (f.zones ?? [{ x0: -f.A - 1, z0: -f.B - 1, w: f.A * 2 + 2, d: f.B * 2 + 2 }]).map(z => ({ level: i + 1, amb, x0: z.x0, z0: z.z0, w: z.w, d: z.d, h: z.h ?? f.h, ...z.y && { y: z.y }, n: z.n ?? f.n ?? Math.round(Math.max(z.w, z.d) * 8), ...(z.cv ?? f.cv) && { cv: z.cv ?? f.cv }, ...z.vy && { vy: z.vy }, ...z.loop && { loop: true } })); });
  const [X0, Z0, X1, Z1] = o.pit, h = Math.max(-X0, -Z0) + 4;
  return {
    id: o.id, anchor: o.anchor, ...o.at && { at: o.at }, ...o.when !== undefined && { when: o.when }, ...o.turn !== undefined && { turn: o.turn }, ...o.since !== undefined && { since: o.since }, title: o.title, sub: o.sub, entry: o.entry, axis: true, levels, regions, step: fs.map(f => f.step), up: Object.fromEntries(fs.flatMap((f, i) => f.up === undefined ? [] : [[i + 1, f.up]])), auto: o.auto ?? [30, 120], big: o.big ?? 1, ...o.ruin && { ruin: o.ruin }, ...o.front && { front: true }, dim: .8,
    open: [], hidden: ['ceil', ...o.hidden ?? []], tall: ['skin', ...o.tall ?? []], apron: ['apron'], core: ['core', ...o.core ?? []],
    within(k, x, y, z) { return o.within(fs[k - 1].tag, x, y, z); },
    view(k) { const f = fs[k - 1]; if (!f) return { ...o.look }; return { x: 0, y: f.y + 1, z: 0, tilt: 46, heading: 0, ...f.look }; },
    hole(k) { const f = fs[k - 1], m = 6 + Math.max(0, -(f?.y ?? 0) - 30) * .18; /* 越深岩壁越往里斜，多让出几米 */ return f ? [...f.pit ?? [-f.A - m, -f.B - m, f.A + m, f.B + m], f.y - (f.base ?? 2.1)] as [number, number, number, number, number] : [X0, Z0, X1, Z1, bed]; },
    dig: { h, south: Z1 + 14, east: X1 + 8, extra: o.reach + 6, deep: -bed + 8, bed, ...o.dig }, reach: o.reach, ...o.over && { over: o.over }, ...o.bench && { bench: o.bench }, clear: Math.hypot(X1, Z1) + 6,
    ...o.see && { see: idx(o.see) }, ...o.under && { under: idx(o.under) }, ...o.label && { label: Object.fromEntries(fs.flatMap((f, i) => o.label![f.tag] ? [[i + 1, o.label![f.tag]]] : [])) },
    solids: o.solids?.filter(q => q.lv <= fs.length) ?? fs.map((f, i) => ({ lv: i + 1, y0: f.y - .5, y1: f.y + f.h, b: [-f.A, -f.B, f.A, f.B] })), rooms: by(f => f.rooms), about: by(f => f.about), note: o.note,
  };
}
