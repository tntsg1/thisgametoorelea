// 13 号避难所（“乐土”）的地面在废城网格里占了哪些街区，以及入口一带的废城还立着几成。大荒漠那一套看到这些格子就不画，场地 sites/letu 在里面画自己的。
// 依据：避难所的入口在一片废弃的大楼中间（986），第一、二道防线之间是成片的钢筋混凝土残骸，有战前的房屋，也有空间站的碎块（1047）。每一处占哪几格是推测。
/** 入口的面内坐标（米） */ export const LT = { x: 2796238.8, y: 79159.5, i: 6826, j: 193 } as const;
/** 每一处占的格子：起点、几列、几行。列往东数，行往北数 */
export const LPLOTS = {
  /** 门口的九个街区 */ door: [-1, -1, 3, 3], /** 环形居住舱的一段 */ ring: [4, 1, 2, 2], /** 圆筒舱段 */ can: [-5, 0, 2, 1], /** 太阳翼 */ wing: [0, 5, 2, 1], /** 旧电梯的爬升舱 */ car: [-4, -4, 1, 1], /** 又一段环 */ arc: [1, -5, 2, 2], /** 小舱段 */ pod: [4, -3, 1, 1],
} as const;
export type LPlotId = keyof typeof LPLOTS;
const LIST = Object.entries(LPLOTS) as [LPlotId, readonly [number, number, number, number]][], on = (a: number, b: number, q: readonly [number, number, number, number]): boolean => a >= q[0] && a < q[0] + q[2] && b >= q[1] && b < q[1] + q[3];
/** 这一格归场地画。繁荣纪元只有大楼自己那一格，别的地方照常是街区 */
export function heldLt(i: number, j: number, whole = false): LPlotId | undefined { const a = i - LT.i, b = j - LT.j; if (a < -5 || a > 5 || b < -5 || b > 5) return; if (whole) return a || b ? undefined : 'door'; for (const [id, q] of LIST) if (on(a, b, q)) return id; }
export const heldLtGLSL = `bool heldL(ivec2 I,float E){ivec2 c=I-ivec2(${LT.i},${LT.j});if(c.x<-5||c.x>5||c.y<-5||c.y>5)return false;if(E>.5)return c.x==0&&c.y==0;${LIST.map(([, q]) => `if(c.x>=${q[0]}&&c.x<${q[0] + q[2]}&&c.y>=${q[1]}&&c.y<${q[1] + q[3]})return true;`).join('')}return false;}`;
/** 入口一带的废城立着几成：中间密，三公里外退回原来的样子 */ const FAR = 3000, NEAR = 1300, TOP = .8;
export const ltDense = (x: number, y: number): number => { const d = Math.hypot(x - LT.x, y - LT.y); if (d >= FAR) return 0; const t = Math.min(1, (FAR - d) / (FAR - NEAR)); return TOP * t * t * (3 - 2 * t); };
export const ltDenseGLSL = `float ltDense(vec2 P){float t=clamp((${FAR}.-length(P-vec2(${LT.x},${LT.y})))/${FAR - NEAR}.,0.,1.);return ${TOP}*t*t*(3.-2.*t);}`;
