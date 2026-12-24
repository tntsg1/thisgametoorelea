// 致远号的外形数据：城市里的外壳（ship.ts）和内部剖面（vaults/lx/zhiyuan）共用，尺寸才对得上。依据见 ship.ts。
export type P = [number, number];
const turn = .358;
/** 露出地面的长度、横截面的半长和半宽、倾角（弧度）和倒向、长轴朝向。舰身正好朝长轴的一头倾，剖面才能沿着舰轴切。用户若要改大小，只动这一行 */
export const SHIP = { H: 6000, A: 540, B: 464, lean: .05, dir: turn + Math.PI, turn };
/** 舰身的轮廓：[占全长的比例, 半长倍率, 半宽倍率]。中部收腰，舰首收成一道斜刃 */
export const HULLS: [number, number, number][] = [[-.03, 1, 1], [.05, 1, 1], [.29, 1.05, 1.06], [.335, .93, .9], [.6, .95, .94], [.64, 1.03, 1.02], [.8, 1, .95], [.93, .74, .56], [1, .4, .13]];
export const six = (a: number, b: number): P[] => [[a, 0], [a * .56, b], [-a * .56, b], [-a, 0], [-a * .56, -b], [a * .56, -b]];
const c = Math.cos(SHIP.lean), s = Math.sin(SHIP.lean);
/** 沿舰轴 h 米处的半长、半宽 */
export const girth = (h: number): P => { const k = Math.min(1, Math.max(-.03, h / SHIP.H)), i = Math.max(1, HULLS.findIndex(q => q[0] >= k)), p = HULLS[i - 1], q = HULLS[i], t = (k - p[0]) / (q[0] - p[0]); return [SHIP.A * (p[1] + (q[1] - p[1]) * t), SHIP.B * (p[2] + (q[2] - p[2]) * t)]; };
/** 离广场地面 y 米高的水平切面，往里收 inset 米。x 沿长轴，舰身朝 +x 倾 */
export const section = (y: number, inset = 0): P[] => Array.from({ length: 6 }, (_, i): P => { let a = 0, b = 0, h = y + 6; for (let n = 0; n < 4; n++) { const g = girth(h); [a, b] = six(Math.max(1, g[0] - inset * 1.12), Math.max(1, g[1] - inset))[i]; h = (y + 6 + a * s) / c; } return [a * c + h * s, b]; });
