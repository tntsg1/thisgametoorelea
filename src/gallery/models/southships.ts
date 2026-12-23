import { destroyer } from './destroyer.ts';
import { freighter } from './freighter.ts';
import { B } from './geo.ts';
import { INNER, LAMPS } from './freighterin.ts';
import { harpoon } from './harpoon.ts';
import { SEA } from './naval.ts';
import { SEAIN } from './navalin.ts';
import type { Model } from './skin.ts';
const box = (color: string): Model['mats'][string] => ['paint', { color, rough: .6, wear: .4, chip: .4, dust: .3, bare: '#6b5140', dustColor: '#6e4a35', size: 1 }];
const mats: Model['mats'] = { ...SEA, ...SEAIN, npaint: ['paint', { color: '#4d5f6c', rough: .5, chip: .06, dust: .1, size: 3 }], nhouse: ['paint', { color: '#62747f', rough: .5, chip: .05, dust: .08, size: 2 }], panel: ['ceramic', { color: '#3a4348', rough: .45, chip: 0, dust: .05 }],
  mpaint: ['paint', { color: '#4e5a4a', rough: .7, wear: .45, chip: .45, dust: .35, bare: '#7a5a48', dustColor: '#6b4a38', alt: '#7a3b2c', size: 2.4 }], mhouse: ['paint', { color: '#a49f8f', rough: .65, wear: .35, chip: .3, dust: .3, bare: '#7a5a48', dustColor: '#6b4a38', size: 1.6 }], shield: ['paint', { color: '#5c6651', rough: .6, wear: .5, chip: .5, bare: '#83888a', size: .6 }], patch: ['steel', { color: '#6f5a4b', rough: .75, wear: .4, chip: .3, dust: .3, dustColor: '#7a4a30', size: .7 }], hatchc: box('#6b4a3a'), cred: box('#8c3a2c'), cblue: box('#2f5673'), cgreen: box('#4a6b50'), cyel: box('#b08a35'), flag: ['cloth', { color: '#2a6f8f', rough: .9, double: true }] };
export const southships: Record<string, Model> = { v_ships: { tol: .045, view: [46, 14, 1], mats, make(b: B) { freighter(b); b.at([-27, 0, 8], 0, () => destroyer(b, { band: 'white' })); b.at([-49, 0, 0], 0, () => harpoon(b)); }, cut: [-1, 0, 0, 0], lights: LAMPS, inner: INNER, glow: { lo: [-8, 1.4, -48], hi: [.6, 23, 47], h: [.6, .5, .6], reach: 4, level: 2.9 },
  rows: [['肉肉号', '玩家的武装货轮', 659], ['礁石号', '北联邦驱逐舰，带 150 毫米舰炮', 762], ['鱼叉号', '南海联盟的战舰', 923], ['全长', '肉肉号 96 米，礁石号 118 米，鱼叉号 112 米', undefined, true], ['肉肉号货舱', '两个，各长 22 米', undefined, true], ['肉肉号主机', '六缸低速二冲程柴油机', undefined, true]],
  parts: [{ name: '肉肉号', at: [6.6, 9.2, 28], ch: 659 }, { name: '礁石号', at: [-27, 17, 18], dir: [0, 1, 0], ch: 763 }, { name: '鱼叉号', at: [-49, 27, 5], dir: [0, 1, 0], ch: 923 }, { name: '100 毫米炮和沙袋', at: [1.4, 12.6, 33.4], guess: true }, { name: '甲板吊', at: [5.9, 15.4, 0], guess: true }, { name: '焊上去的装甲板', at: [6.6, 18.4, -31], guess: true },
    { name: '六缸低速柴油机', at: [0, 5.6, -31], inner: true, guess: true, r: 5 }, { name: '后货舱：剖开的集装箱', at: [0, 5.4, -12.6], inner: true, guess: true, r: 7 }, { name: '前货舱：轮式装甲车', at: [0, 6.8, 9], inner: true, guess: true, r: 7 }, { name: '厨房和餐厅', at: [-1, 10.4, -31], inner: true, guess: true, r: 4 }, { name: '医务室和住舱', at: [-1, 13, -31], inner: true, guess: true, r: 4 }, { name: '驾驶台', at: [-1, 18.4, -31], inner: true, guess: true, r: 4 }, { name: '炮弹提升机', at: [0, 7, 32.4], inner: true, guess: true, r: 5 }, { name: '锚链舱', at: [-1, 7, 39.4], inner: true, guess: true, r: 4 }, { name: '舵机舱', at: [-1, 8, -44], inner: true, guess: true, r: 4 }],
  tick(t, n) { const r = n('rad'); if (r) r.rotation.y = t * .5; } } };
