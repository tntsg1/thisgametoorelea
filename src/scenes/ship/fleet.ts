// 钢铁之心号哪几章停在哪里。坐标在各自场地里量：x 向东、z 向南、a 是艇首方向、y 是艇身中线的海拔。锚链、升降梯和吊塔仍由各场地自己画（city/sites/luoye/airship.ts）。
// 高度和朝向：落叶岭见 luoye/plan.ts；其余各处原文只说停在哪里，高度和朝向是推测。
import { BASE } from '../city/sites/luoye/plan.ts';
export interface Berth { key: string; from: number; to: number; x: number; z: number; a: number; y: (ch: number) => number; /** 桨转不转 */ still?: (ch: number) => boolean; /** 右翼：断了（402–406）、吊着等焊（407–408） */ wing?: (ch: number) => 'gone' | 'hung' | undefined; /** 前炮舱炸了没修 */ burnt?: (ch: number) => boolean }
export const FLEET: Berth[] = [
  { key: 'll:108.02,32.87', from: 377, to: 409, x: BASE.x, z: BASE.z, a: BASE.a, y: ch => 479.7 + (ch < 404 ? 552 : ch < 406 ? 478 : 162), still: ch => ch >= 404, wing: ch => ch >= 407 ? 'hung' : ch >= 402 ? 'gone' : undefined, burnt: ch => ch >= 403 },
  { key: 'oasis:fengrao', from: 442, to: 446, x: -2100, z: -420, a: .42, y: () => 1464.1 + 860 },
  { key: 'oasis:xiongshi', from: 452, to: 453, x: 30, z: -205, a: 0, y: () => 1391 + 330 },
  { key: 'oasis:lieying', from: 495, to: 497, x: 30, z: 300, a: 0, y: () => 898 + 330 },
  { key: 'll:36,6', from: 504, to: 515, x: 14.79, z: -321.3, a: .1158, y: ch => 449.4 + (ch >= 510 ? 33 : 168), still: () => true },
  { key: 'qingquan:', from: 518, to: 585, x: -6700, z: -16900, a: .89, y: () => 378 + 300, still: () => true }, // 停在榆木区边上，没有再往曙光城靠（518、555）
  { key: 'jinhe:', from: 588, to: 615, x: 600, z: -12500, a: 1.57, y: () => 493 + 620 }, // 锦河市郊区的上空，离城里的怪物十几公里（588、608）
  { key: 'll:107.978,24.047', from: 740, to: 755, x: 1300, z: 1810, a: -.06, y: () => 183.1 + 160, still: () => true },
];
export const berth = (ch: number) => FLEET.find(b => ch >= b.from && ch < b.to);
