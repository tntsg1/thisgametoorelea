// 地下洋流管道在丰饶之都西堤底下的一段：平面和尺寸。
// 写到的：大荒漠和落霞地下有战前的洋流输送管道，把海水一路送往大裂谷和大陆正中，漏出来的是淡化过的海水（502、529）；河堤整圈是合金，里面的淡水取之不尽，脏水也会重新变干净，没人知道原理（431）。
// 推测：内径一百米、走向、每隔六百米一道净化环、净化大厅、竖井和泵、河堤里面的水库。
// 坐标：米，x 朝堤里（城），z 沿着河堤，y 是离堤脚地面多高。剖面在 z = 0，镜头从 +z 一侧看；主管往 -z 伸出五公里多，水也往 -z 流。
export type Era = [number, number];
export const { PI, sin, cos, min, max, abs, floor, round, hypot, atan2, sqrt } = Math, TAU = PI * 2;
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
// ───────── 主管 ─────────
/** 内半径、管片外半径、管心高度、水面高度 */ export const R = 50, RO = 54, YC = -142, WL = YC - 3;
/** 管底，也是这一层的地面 */ export const Y3 = YC - R;
/** 一节多长；灯光只烘一节，沿管子重复 */ export const BAY = 24;
/** 直管从哪里到哪里：剖面往北五千四百米，往南六百米（只有走在里面才看得到） */ export const Z0 = -5400, Z1 = 600;
/** 两侧检修道：里外边离管心多远、走道面高度 */ export const DK0 = 43.4, DK1 = 50.6, YD = YC + 3.6;
/** 管顶两条灯带离正上方的角度（弧度）和半宽（米） */ export const LA = .3, LW = .9;
/** 水下灯的高度 */ export const UL = WL - 5;
/** 净化环：第一道在哪里、隔多远、几道、半长、环的内半径 */ export const RZ = -180, RD = 600, RN = 9, RH = 8, RR = 43.6;
export const rings: number[] = Array.from({ length: RN }, (_, i) => RZ - RD * i);
/** 每过一道，水里还剩多少盐（百分之几） */ export const SALT = ['3.5', '2.1', '0.9', '0.2', '0.05', '0.03', '0.02', '0.02', '0.02', '0.02'] as const;
/** 在 z 处水已经过了几道净化环 */ export const passed = (z: number): number => rings.filter(r => z < r).length;
// ───────── 时期 ─────────
/** 战前灯全亮；打完仗两百年，水照样流，灯坏了一部分 */ export const BEFORE: Era = [-1e9, -2], AFTER: Era = [-1, 1e9];
/** 废土时期第 b 节、第 s 排的灯还亮不亮：坏的多半三节连成一片，另外零星坏几盏。着色器查的表也由它算，见 tube.ts 的 lampTable */
const mod = (a: number, n: number): number => a - n * floor(a / n);
export const alive = (b: number, s: number): boolean => { const c = floor(b / 3); return mod(c * 5 + s * 4 + mod(c * c, 7), 11) >= 3.5 && mod(b * 7 + s * 5 + mod(b * b, 11), 13) >= 1.5; };
// ───────── 剖面 ─────────
/** 开挖的左右和底 */ export const PX = 320, BED = YC - RO - 6;
/** 出水口在河堤的第几段（见 oasis/dam.ts），一圈 240 段；河堤半径 */ export const SEG = 125, RDAM = 10000, ANG = SEG * TAU / 240;
/** 剖面中心在丰饶之都坐标里的位置，和 x 轴转过的角度 */ export const AT = { x: cos(ANG) * RDAM, z: sin(ANG) * RDAM }, TURN = ANG - PI;
/** 局部坐标换成丰饶之都的坐标 */ export const toSite = (x: number, z: number): [number, number] => { const c = cos(TURN), s = sin(TURN); return [AT.x + x * c - z * s, AT.z + x * s + z * c]; };
/** 在主管的空腔里 */ export const inPipe = (x: number, y: number, z: number, m = 0): boolean => z > Z0 + m && z < Z1 - m && hypot(x, y - YC) < R - m;
