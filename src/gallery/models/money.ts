// 货币。银币（第二代）按第 210、211 章：10 克，九成银一成铜；正面艺术体“N”，像数字 1；背面裂爪蟹的钳子沿边缘围成“F”，纹路像分叉的橄榄枝；边缘粗齿、细齿各 202 条。
import type { P2 } from './geo.ts';
import { Relief, bez, coin } from './relief.ts';
import type { Model } from './skin.ts';

/** 硬币盘面：外圈凸边，圆角过渡 */
const rim = (r: number) => Math.min(1, Math.max(0, (r - .875) / .018));
/** 粗齿和细齿相间的边 */
const teeth = (n: number, depth: number) => (u: number) => { const k = u * n % 1, big = Math.max(0, 1 - Math.abs(k - .3) / .22), fine = Math.max(0, 1 - Math.abs(k - .8) / .09) * .6; return (1 - Math.min(1, big + fine)) * depth; };
const face = (g: Relief, k = .20) => (x: number, y: number) => { const q = rim(Math.hypot(x, y)); return (-.10 + g.at(x, y) * k) * (1 - q) + q * .06; };

const silver: Model = {
  float: true, view: [-24, 14, 1.02], mats: { silver: ['silver', { rough: .27, grain: .00025, bump: .05, dust: .30, dustColor: '#4e4a44', chip: 0 }] },
  make(b) {
    // 10 克、九银一铜，密度约 10.3；取直径 30 毫米，厚约 1.4 毫米（尺寸为推测）
    const F = new Relief(), s = .5; // 左竖短、右竖长，斜笔从左上落到右下：远看是 N，近看又像 1
    F.poly([[-.74, -.92], [-.74, .30], [-.40, .62], [.36, -.34], [.36, .98], [.76, 1.12], [.76, -.92], [.44, -.92], [-.40, .10], [-.40, -.92]].map(p => [p[0] * s, p[1] * s] as P2)); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; F.line([[Math.sin(a) * .76, Math.cos(a) * .76], [Math.sin(a) * .83, Math.cos(a) * .83]], .006); } F.blur(1.6);
    // 钳臂沿左缘向上，两根钳指向右展开，成为 F 的两横；鳞片状的叶子沿臂和指排列
    const K = new Relief(); K.arc(.62, -2.35, -4.35, t => .060 + .055 * t); K.poly([...bez([[-.30, .66], [.02, .86], [.42, .74], [.60, .40]]), ...bez([[.60, .40], [.36, .54], [.06, .52], [-.26, .40]])]).poly([...bez([[-.58, .20], [-.20, .34], [.20, .22], [.36, -.06]]), ...bez([[.36, -.06], [.12, .06], [-.20, .04], [-.54, -.06]])]);
    for (let i = 0; i < 9; i++) { const a = 2.42 + i * .215; K.leaf(Math.cos(a) * .55, -Math.sin(a) * .55, -a - 2.35, .17 - i * .004).leaf(Math.cos(a) * .70, -Math.sin(a) * .70, -a - .75, .13); } for (let i = 0; i < 5; i++) K.leaf(-.12 + i * .13, .42 - i * i * .006, -.9 + i * .05, .12).leaf(-.30 + i * .13, -.02 - i * i * .005, -1.0 + i * .05, .11); K.blur(1.3);
    b.m('silver'); coin(b, { R: .015, T: .0014, front: face(F), back: face(K), edge: teeth(202, .011), n: 202 * 12, rows: 10, face: 70000 });
  },
  rows: [['重量', '10 克', 210], ['成分', '银 90%，铜 10%', 210], ['直径', '30 毫米', undefined, true]],
  parts: [{ name: '艺术体“N”，也像数字 1', at: [.0056, .0050, .0009], dir: [0, 0, 1], ch: 211 }, { name: '粗齿边、细齿边各 202 条', at: [.0106, -.0106, 0], dir: [.7, -.7, .8], ch: 211 }, { name: '背面：裂爪蟹钳子围成“F”', at: [.0072, .0066, -.0009], dir: [0, 0, -1], ch: 211 }],
};
export const money: Record<string, Model> = { m_silver: silver };
