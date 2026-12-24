// 地面上的楼：把一座楼的楼层表换成剖面系统用的 Spec，并给出取景。只放数据和算式，主线程和 Worker 都会用到。几何的写法见 raise.ts，说明见 docs/cloud/理想城-内部.md。
import type { Era } from './scellar.ts';
import type { Level, Room, Spec } from './spec.ts';

/** 一层。y 是楼面高出入口地面多少，h 是净高（到上一层楼板底）。rep：标准层，从 y 起往上共 rep 层，每层 h 米，只写一层的家具，灯光也只烘一层 */
export interface Floor { /** 按钮上的字，四个字以内；也是 raise() 里对应的名字 */ tag: string; name: string; y: number; h: number; about: string; rooms: Room[]; rep?: number; /** 这一层的半长、半宽，不给就用整座楼的 */ A?: number; B?: number; /** 这一层剖在哪里：局部 z 坐标，不给就用整座楼的 cut。楼身越往上越歪的，每层写自己的 */ cut?: number; /** 灯光范围的中心，默认 0 */ x?: number; z?: number; open?: number; /** 透进多少天光：默认 1，没有窗的楼层写 0 */ sun?: number; /** 露天的楼层：写多少米，太阳就照进多深。楼顶写 400 */ sky?: number; /** 这一层的平面是椭圆还是矩形 */ round?: boolean; say?: string; lit?: [number, number][]; era?: Era; amb?: number; /** 地面光照图长边的格数，默认 768 */ n?: number; /** 光照体的格距（米），大舱室放粗 */ cv?: number; /** 光照体竖向的格数，默认按层高定、最多 24；又高又大的层写小一点，生成快得多 */ vy?: number; /** 单看这一层时的距离、俯角（从竖直算起）和方向 */ d?: number; tilt?: number; heading?: number; /** 又高又瘦的层：取景看向楼面以上多少米，默认 1 */ eye?: number }
export interface Tower { id: string; anchor: string; /** 楼的中心和朝向，城市坐标；不给就用锚点 */ at?: [number, number]; ground?: [number, number]; turn?: number; title: string; sub: string; note: string; since?: number;
  /** 外墙连同凸出物的半长、半宽和总高，切口按它开 */ a: number; b: number; top: number; /** 室内的半长、半宽 */ A: number; B: number; /** 剖切面的局部 z 坐标，默认 0：正好切成两半 */ /** 平面是椭圆，不写就是矩形 */ round?: boolean; /** 见 spec.ts 的 tower */ half?: boolean; pit?: [number, number?]; pale?: number; far?: number; apart?: boolean | 'row'; low?: number; cut?: number; foot?: number; side?: number; front?: number; /** 全貌的取景：看向多高、多远 */ look?: { y?: number; d?: number; tilt?: number; /** 默认从楼的 +z 一侧看；前面挡得厉害就换个方向 */ heading?: number }; floors: Floor[] }

export function tower(o: Tower): Spec {
  const fs = [...o.floors].sort((p, q) => q.y - p.y), cut = o.cut ?? 0, amb = (f: Floor): [number, number, number] => { const v = f.amb ?? .3; return [v * .96, v, v * 1.05]; };
  const levels: Level[] = fs.map((f, i) => ({ k: i + 1, y: f.y, h: f.h * (f.rep ?? 1), r: Math.max(f.A ?? o.A, f.B ?? o.B), name: f.name, tag: f.tag, open: f.open ?? -1e9, on: [1, 1], dado: [0, 0, 0, 0], say: f.say ?? `离地 ${Math.round(f.y)}${f.rep ? `–${Math.round(f.y + f.h * f.rep)}` : ''} 米（推测）`, ...f.lit && { lit: f.lit }, ...f.era && { era: f.era } })), by = <T>(g: (f: Floor) => T) => Object.fromEntries(fs.map((f, i) => [i + 1, g(f)])) as Record<number, T>;
  return {
    id: o.id, anchor: o.anchor, ...o.at && { at: { x: o.at[0], z: o.at[1], ground: o.ground ?? o.at } }, turn: o.turn ?? 0, ...o.since && { since: o.since }, title: o.title, sub: o.sub, entry: [0, 0], axis: true, levels, step: fs.map(f => f.cut ?? cut), up: by(f => f.cut ?? cut),
    open: [], hidden: ['ceil', ...fs.some(f => f.rep) ? Array.from({ length: 48 }, (_, i) => `ceil${i}`) : []], tall: ['skin'], apron: [], core: [], big: Math.max(1, o.top / 700), auto: [0, 0],
    regions: fs.map((f, i) => { const A = (f.A ?? o.A) + 1, B = (f.B ?? o.B) + 1; return { level: i + 1, x0: (f.x ?? 0) - A, z0: (f.z ?? 0) - B, w: A * 2, d: B * 2, h: f.h, amb: amb(f), win: [+(f.round ?? o.round ?? false), f.sun ?? 1, f.sky], ...f.rep && { rep: true }, ...f.n && { n: f.n }, ...f.cv && { cv: f.cv }, ...f.vy && { vy: f.vy } }; }),
    within(k, x, _y, z) { const f = fs[k - 1]; return Math.abs(x - (f.x ?? 0)) < (f.A ?? o.A) && Math.abs(z - (f.z ?? 0)) < (f.B ?? o.B); },
    view(k) { const f = fs[k - 1]; if (!f) return { x: 0, y: o.look?.y ?? o.top * .5, z: 0, d: o.look?.d ?? 0, tilt: o.look?.tilt ?? 64, heading: o.look?.heading ?? 0 }; const A = f.A ?? o.A, B = f.B ?? o.B; return { x: f.x ?? 0, y: f.y + (f.eye ?? 1) + ((f.rep ?? 1) - 1) * f.h, z: f.z ?? 0, d: f.d ?? Math.max(A * 2, B * 2.7) * 1.12, tilt: f.tilt ?? 46, heading: f.heading ?? o.look?.heading ?? 0 }; },
    hole: () => [-o.a, -o.b, o.a, o.b, -1], tower: { a: o.a, b: o.b, top: o.top, cut, foot: o.foot ?? .4, side: o.side ?? 14, front: o.front ?? 60, half: o.half, far: o.far, pale: o.pale, apart: o.apart, pit: o.pit, low: o.low },
    solids: [], rooms: by(f => f.rooms), about: by(f => f.about), note: o.note,
  };
}
/** 取景：全貌让整座楼占满没被面板盖住的画面；单看一层往左让开面板 */
export function stand(s: Spec, k: number, side: number, fovY: number, aspect: number): ReturnType<Spec['view']> {
  const v = { ...s.view(k) }, T = s.tower!, t = Math.tan(fovY / 2); /* 前面的楼已经剖掉，高楼的全貌可以放平了看 */ if (!k && T.top > 150 && T.top > T.a /* 又宽又矮的厂区还是俯看 */) v.tilt = Math.max(v.tilt ?? 0, 79); if (!k && !v.d) v.d = Math.max(T.top * 1.16 / (2 * t), T.a * 2.6 / (2 * t * Math.max(.4, aspect - side))) + T.b; const q = .5 * side * t * v.d, a = v.heading * Math.PI / 180; return { ...v, x: v.x - Math.cos(a) * q, z: v.z - Math.sin(a) * q };
}
