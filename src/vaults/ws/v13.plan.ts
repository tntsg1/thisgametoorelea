// 13 号避难所“乐土”的平面和尺寸：西头是电梯、长走廊、平躺的齿轮门和落地窗，中间是峡谷一样的城，东头是轨道枢纽，城底下是最深处的会议室。
// 写到的：至少一公里深、墙门让开十多米宽、长走廊、大厅、闸门平躺着往下沉、拱门、合金通道、落地窗（987）；两面楼像山崖、蓝天和白云、看不到底、灯带、管道和桥串着水晶球（987）；博物馆（1006）；枢纽、机房、广播、闸门（1045）；最深处的会议室、炸掉的走廊（1043–1045）。
// 尺寸是推测，依据见 docs/cloud/资料-大荒漠.md。x 朝东，z 朝南，原点在城的正中；y 是离地面多高。城里的高度从城底 YC 算起。
export type R4 = [number, number, number, number]; export type P3 = [number, number, number]; export type Era = [number, number];
export const { min, max, abs, round, floor, sin, cos, hypot, PI, sqrt } = Math, TAU = PI * 2;
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t, ease = (a: number, b: number, v: number): number => { const t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// ───────── 时期 ─────────
/** 住着上百万人 */ export const LIVE: Era = [-1e9, 1044], /** 守望者起事：占下枢纽，闸门落下，列车停开，大门锁死（1045） */ WAR: Era = [1045, 1047], /** 居民往外撤（1048） */ LEAVE: Era = [1048, 1049], /** 关了门，没有人了（1050） */ SHUT: Era = [1050, 1e9];
export const OPEN: Era = [-1e9, 1049], /** 会议室外的走廊炸掉以后 */ BLOWN: Era = [1045, 1e9], WHOLE: Era = [-1e9, 1044], STILL: Era = [1045, 1e9], ALL: Era = [-1e9, 1e9];
// ───────── 城 ─────────
/** 城底、一级多高、几级、一层多高、一段（三层）多高、一段多宽 */ export const YC = -830, TIER = 80, NT = 8, FH = 4, SEG = 12, MW = 24;
/** 第 i 级楼的正面离中线多远：越往上越宽，太阳灯才照得到每一层 */ export const face = (i: number): number => 90 + 100 * i / 7;
/** 楼多深、楼群两端到哪里、端墙正中到哪里 */ export const DEEP = 40, XT = 540, XE = 600, /** 顶上半宽 */ TOPW = face(NT - 1), ROCK = TOPW + DEEP;
/** 楼顶和天幕：起拱高度、矢高 */ export const YR = NT * TIER, SPRING = 664, RISE = 86, CROWN = SPRING + RISE, RQ = (ROCK * ROCK + RISE * RISE) / 2 / RISE;
/** 天幕在离中线 z 处多高（从城底算） */ export const vault = (z: number, d = 0): number => SPRING + RISE - RQ + sqrt(max(0, (RQ + d) ** 2 - z * z));
/** 太阳灯 */ export const SUN: P3 = [70, CROWN - 9, -34];
/** 每面楼从西到东各有几段宽，中间隔一道 12 米的凹槽 */ export const SLOT = 12, ROWN = [4, 3, 4, 3, 5, 3, 4, 3, 4, 3, 4], ROWS = [3, 4, 3, 4, 4, 3, 5, 3, 4, 4, 3];
export interface Tower { s: 1 | -1; j: number; x: number; n: number; /** 最上面一级有几段 */ top: number }
export const TOWERS: Tower[] = ([[-1, ROWN], [1, ROWS]] as [1 | -1, number[]][]).flatMap(([s, q]) => { let x = -XT; return q.map((n, j) => { const t = { s, j, x, n, top: 3 + (j * 5 + (s > 0 ? 2 : 0)) % 4 }; x += n * MW + SLOT; return t; }); });
export const SLOTS: [1 | -1, number][] = TOWERS.filter(t => t.x > -XT).map(t => [t.s, t.x - SLOT / 2]);
/** 端墙：两边在 XT，正中鼓到 XE。t 是 -1 到 1 */ export const endX = (t: number): number => mix(XE, XT, t * t);
// ───────── 横撑、管道、水晶球 ─────────
/** 第 i 级顶上横撑的桁架顶面；管道和球坐在上面 */ export const strutY = (i: number): number => TIER * (i + 1) - 1;
export interface Line { i: number; z: number; balls: [number, number][] }
/** 一条条粗管道，沿城的长向笔直穿过一串球：[x, 半径] */
export const LINES: Line[] = [
  { i: 6, z: -62, balls: [[-392, 30], [-84, 32], [292, 30]] }, { i: 6, z: 66, balls: [[-236, 30], [116, 32], [452, 28]] }, { i: 5, z: 4, balls: [[-452, 28], [-150, 30], [208, 30]] },
  { i: 4, z: -46, balls: [[-312, 27], [36, 28], [412, 27]] }, { i: 4, z: 50, balls: [[-122, 26], [268, 27]] }, { i: 3, z: 2, balls: [[-424, 25], [128, 26], [470, 23]] }, { i: 2, z: -8, balls: [[-236, 24], [326, 23]] }, { i: 1, z: 6, balls: [[12, 22]] },
];
/** 管道的半径；管道中心、球心比横撑顶面高多少 */ export const TR = 4.3, TUP = TR + .5;
export const lineY = (l: Line): number => strutY(l.i) + TUP;
export interface Ball { x: number; y: number; z: number; r: number; i: number; v: number }
export const BALLS: Ball[] = LINES.flatMap(l => l.balls.map(([x, r]) => ({ x, y: lineY(l), z: l.z, r, i: l.i, v: 0 }))).map((b, v) => ({ ...b, v }));
/** 没有球的横撑：每级几道，和上下级错开 */
export const STRUTS: { i: number; x: number; ball: boolean }[] = [...BALLS.map(b => ({ i: b.i, x: b.x, ball: true })), ...Array.from({ length: 7 }, (_, i) => Array.from({ length: 6 }, (_, j) => -470 + 184 * j + (i % 2 ? 84 : 0) + (i * 37 + j * 23) % 17).filter(x => abs(x) < 515 && !BALLS.some(b => b.i === i && abs(b.x - x) < 78)).map(x => ({ i, x, ball: false }))).flat()];
/** 细的人行天桥：斜着跨过去，[第几级, 级内多高, 北端 x, 南端 x] */
export const WALKS: [number, number, number, number][] = [[6, 36, -500, -410], [6, 36, 20, -90], [6, 48, 380, 500], [5, 36, -330, -250], [5, 24, 90, 10], [5, 48, 330, 420], [4, 36, -470, -520], [4, 36, 160, 240], [3, 48, -260, -170], [3, 24, 250, 170], [2, 36, -90, -10], [2, 36, 450, 380], [1, 36, -340, -290], [1, 36, 220, 180]];
// ───────── 上层：电梯、走廊、闸门、落地窗 ─────────
export const YA = -155, YG = -200, LIFT: [number, number] = [-932, 0];
/** 电梯厅、长走廊、大厅 */ export const HALLA: R4 = [-944, -13, -906, 13], PASS: R4 = [-906, -6.5, -806, 6.5], GREAT: R4 = [-806, -38, -722, 38];
/** 平躺的齿轮门：中心和半径 */ export const GEAR = { x: -764, z: 0, r: 15 } as const;
export const HA = 9, HP = 7.5, HG = 24;
/** 沉到底的圆厅、合金通道、落地窗前厅 */ export const WELL = 17.5, DUCT: R4 = [-746.6, -5.2, -642, 5.2], DECK: R4 = [-642, -32, -603.5, 32], HD = 6.6, HW = 15;
// ───────── 街区：北面第 6 级（从城底算 400 米）的底下三层 ─────────
export const TB = 5, YB = YC + TB * TIER, ZB = -face(TB), HB = 11.6;
/** 街区占北面正中那座楼的五段 */ export const TW = TOWERS.find(t => t.s < 0 && t.j === 4)!, BX0 = TW.x, BX1 = TW.x + TW.n * MW;
export const STREET: R4 = [BX0, ZB - DEEP, BX1, ZB];
// ───────── 枢纽：东头，接第 5 级的两条管道 ─────────
export const HUBI = 4, YH = YC + strutY(HUBI) - .3, HUB: R4 = [612, -86, 756, 86], HH = 27;
/** 检修廊、机房、广播室、值班室：站厅东侧的二层 */ export const YM = 9.2, ANNEX: R4 = [728, -86, 756, 86];
// ───────── 最深处 ─────────
export const YD = -866, HX = 7.6, MEET: R4 = [-22, -46, 22, -20], COR: R4 = [-70, -16, 78, -9], SERV: R4 = [30, -46, 78, -20], HEAD: R4 = [-46, -46, -26, -20], GUARD: R4 = [-70, -46, -50, -20], HEAT: R4 = [-70, -5, 28, 26], LOCK: R4 = [32, -5, 78, 26];
/** 从地面到长廊的真实深度，图上把上面八百多米岩石省略了 */ export const TRUE = 1000;
export const inR = (r: R4, x: number, z: number, m = 0): boolean => x > r[0] + m && x < r[2] - m && z > r[1] + m && z < r[3] - m;
/** 在城里：峡谷的净空（y 从城底算） */
export const inCity = (x: number, y: number, z: number): boolean => { if (y < -1 || abs(x) > XE - 1) return false; const i = min(NT - 1, max(0, floor(y / TIER))), w = y > YR ? ROCK - 2 : face(i) + 1; if (abs(z) > w || y > vault(z) - 2) return false; return abs(x) < endX(z / w) - .5; };
