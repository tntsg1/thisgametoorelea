// 牛马号与“忠诚号”。牛马号剖开，外形在 oxship.ts、内部在 oxshipin.ts；“忠诚号”整机，外形在 ironship.ts
import { B, type V3 } from './geo.ts';
import { LEGION, LOYAL_PROPS, loyal } from './ironship.ts';
import { SEAIN } from './navalin.ts';
import { TILT, oxship } from './oxship.ts';
import { INNER, LAMPS } from './oxshipin.ts';
import { BASE } from './ships.ts';
import type { Mark, Model } from './skin.ts';
import { spear } from './tanks.ts';
import { LOOK } from '../../shared/style.ts';

const box = (color: string): Model['mats'][string] => ['paint', { color, rough: .6, wear: .4, chip: .4, dust: .3, bare: '#6b5140', dustColor: '#6e4a35', size: 1 }];
/** 集团标志：两只牛角托着一只齿轮。推测 */
export const ox = (g: CanvasRenderingContext2D, w: number, h: number) => { const s = Math.min(w, h); g.save(); g.translate(w / 2, h / 2); g.scale(s / 100, s / 100); g.lineWidth = 9; g.lineCap = 'round'; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * 14, -8); g.bezierCurveTo(k * 40, -8, k * 46, -26, k * 38, -44); g.stroke(); } g.beginPath(); g.moveTo(-17, -10); g.lineTo(17, -10); g.lineTo(12, 26); g.lineTo(7, 38); g.lineTo(-7, 38); g.lineTo(-12, 26); g.closePath(); g.fill(); g.restore(); };
/** “忠诚号”的位置 */
const LOY: V3 = [-96, 10, -14];
const airships: Model = {
  tol: .06, float: true, view: [48, 9, 1], cut: [-1, 0, 0, 0], lights: LAMPS, inner: INNER, glow: { lo: [-22, -28, -78], hi: [.6, 21, 96], h: [1.0, .7, 1.0], reach: 5, level: 1.35 },
  mats: { ...BASE, ...SEAIN, ...LEGION, cred: box('#8c3a2c'), cgreen: box('#4a5a46'), cgrey: box('#6d7276'), oxhull: ['paint', { color: '#b7b4a6', rough: .5, wear: .25, chip: .1, dust: .3, dustColor: '#7a6c58', size: 5 }], lamp3: ['lamp', { color: '#5fd08a', glow: 2.2 }], oxfin: ['paint', { color: '#b7b4a6', rough: .5, wear: .25, chip: .1, dust: .3, dustColor: '#7a6c58', size: 5, whole: true }], oxband: ['paint', { color: '#2f5c86', rough: .5, wear: .3, chip: .16, dust: .18, size: 3 }], oxgold: ['paint', { color: '#c9862e', rough: .5, chip: .2, dust: .15, size: 2 }], oxdark: ['steel', { color: '#3d4347', rough: .55, chip: .12, metal: .45, dust: .15 }], rubber: ['rubber', { color: '#22262a', rough: .85 }], iglass: ['glass', { color: '#8fb0ba', opacity: .22 }], liner: ['cloth', { color: '#a29f92', rough: .95, sheen: '', cap: '#b8904a' }], rib: ['alloy', { color: '#8d9495', rough: .42, dust: .08 }], truss: ['paint', { color: '#b0aea2', rough: .6, chip: .1, dust: .06, whole: true }],
    bag: ['cloth', { color: '#a9a494', rough: .82, whole: true, double: true }], bagin: ['cloth', { color: '#b9b09a', rough: .86, double: true, cap: '#d8c9a0' }], rope: ['cloth', { color: '#5f584a', rough: .95, whole: true }] },
  marks: [[1, 19.95], [-1, -19.95]].flatMap(([s, x]) => [{ text: '牛马集团', at: [x, 3.0, s > 0 ? 6 : 6], n: [s, .16, 0], h: 5.4, color: '#2f5c86', worn: .5 }, { text: '', at: [x * .985, 3.0, s > 0 ? 30 : -14], n: [s, .16, .03], h: 9, ratio: 1, color: '#c9862e', worn: .5, draw: ox }, { text: '忠诚', at: [LOY[0] + s * 13.3, LOY[1] + 5.2, LOY[2] + 66], n: [s, .3, .3], h: 5, color: LOOK.legion.trim, worn: .5 }, { text: '', at: [LOY[0] + s * 17.5, LOY[1] + 5.6, LOY[2] + 36], n: [s, .2, .03], h: 9, ratio: .5, color: LOOK.legion.trim, worn: .8, draw: spear }]) as Mark[],
  rows: [['牛马号', '牛马集团的运输飞艇', 674], ['“忠诚号”', '军团的钢铁飞艇', 731], ['牛马号全长', '190 米', undefined, true], ['牛马号浮力', '九只氦气囊，约十六万立方米', undefined, true], ['牛马号动力', '两台燃气轮机发电，六台可转向涵道风扇', undefined, true], ['“忠诚号”全长', '216 米', undefined, true], ['“忠诚号”浮力', '反重力单元', undefined, true]],
  parts: [{ name: '牛马号', at: [17, 11, 30], ch: 674 }, { name: '“忠诚号”', at: [LOY[0] + 14, LOY[1] + 11, LOY[2] + 48], dir: [1, .5, 0], ch: 731 }, { name: '可转向涵道风扇', at: [31, -8.5, 46], guess: true }, { name: '吊运平台', at: [4.6, -36, 6], guess: true }, { name: '驾驶吊舱', at: [4.4, -24, 60], guess: true }, { name: '背部塔楼', at: [LOY[0] + 4.8, LOY[1] + 22.4, LOY[2] - 8], dir: [1, .5, 0], guess: true },
    { name: '氦气囊', at: [6, 6, -31], inner: true, guess: true, r: 14 }, { name: '剖开的气囊和放气阀', at: [-2, 8, -13], inner: true, guess: true, r: 13 }, { name: '放空检修的气囊', at: [-3, 12, 23], inner: true, guess: true, r: 13 }, { name: '轴向步道', at: [-.2, 1.2, 20], inner: true, guess: true, r: 8 }, { name: '货舱和桥式吊车', at: [-.5, -12.6, 4], inner: true, guess: true, r: 11 }, { name: '燃气轮机发电机组', at: [0, -15.6, -41], inner: true, guess: true, r: 8 }, { name: '氦气储瓶和压缩机', at: [0, -14.6, 41], inner: true, guess: true, r: 8 }, { name: '船员生活区', at: [-1, -8, 10], inner: true, guess: true, r: 7 }, { name: '驾驶台', at: [-1, -25, 61], inner: true, guess: true, r: 6 }, { name: '压载水舱', at: [0, -14.6, 55], inner: true, guess: true, r: 8 }, { name: '系留绞盘', at: [-1, -2.6, 85], inner: true, guess: true, r: 7 }, { name: '舵机舱', at: [-1, -7, -67], inner: true, guess: true, r: 6 }],
  make(b: B) { oxship(b); b.at(LOY, 0, () => loyal(b)); },
  tick(t, n) { LOYAL_PROPS.forEach((p, i) => { const o = n('q' + i); if (o) o.rotation.z = -t * (1.3 + i * .07) * Math.sign(p[0]); }); const r = n('rad2'); if (r) r.rotation.y = t * .5; for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const o = n('f' + i + s); const a = t * (1.5 + i * .1) * s / 2, q = Math.sin(a); if (o) o.quaternion.set(0, -Math.sin(TILT) * q, Math.cos(TILT) * q, Math.cos(a)); } },
};
export const airfleet: Record<string, Model> = { v_airships: airships };
