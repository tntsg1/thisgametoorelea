import { B } from './geo.ts';
import { SEA } from './naval.ts';
import { SEAIN } from './navalin.ts';
import type { Model } from './skin.ts';
import { trooper } from './trooper.ts';
import { INNER, LAMPS } from './trooperin.ts';
const box = (color: string): Model['mats'][string] => ['paint', { color, rough: .6, wear: .4, chip: .4, dust: .3, bare: '#6b5140', dustColor: '#6e4a35', size: 1 }];
const mats: Model['mats'] = { ...SEA, ...SEAIN, lpaint: ['paint', { color: '#4b5054', rough: .55, wear: .3, chip: .24, dust: .16, bare: '#6b5140', dustColor: '#7b5b45', size: 3 }], lhouse: ['paint', { color: '#a7a69c', rough: .55, wear: .28, chip: .2, dust: .14, bare: '#7a5a48', dustColor: '#7b5b45', size: 2 }], hatchc: box('#5d6166'), cred: box('#8c3a2c'), cgreen: box('#4a5a46'), cgrey: box('#6d7276'), gold: ['gold', { color: '#b98e3c', rough: .4 }], lflag: ['cloth', { color: '#7d1f1a', rough: .9, double: true }] };
export const rescue: Record<string, Model> = { v_rescue: { tol: .045, view: [46, 14, 1], mats, make(b: B) { trooper(b); }, cut: [-1, 0, 0, 0], lights: LAMPS, inner: INNER, glow: { lo: [-12, 1.4, -84], hi: [.6, 31, 84], h: [.8, .55, .8], reach: 4, level: 3.0 },
  rows: [['用途', '运输船，载着一支兵团开往永夜港', 883], ['全长', '168 米', undefined, true], ['船宽', '23 米', undefined, true], ['载员', '约 1500 人，四层兵员甲板', undefined, true], ['车辆甲板', '长 38 米，净高 5 米', undefined, true], ['救生艇', '18 艘', undefined, true]],
  parts: [{ name: '救生艇：两排十八艘', at: [10.4, 20.2, -4], guess: true }, { name: '驾驶台', at: [3, 24, 22.8], guess: true }, { name: '直升机平台', at: [2, 14.4, -56], guess: true }, { name: '甲板吊和前货舱', at: [5, 16, 42], guess: true }, { name: '舷侧滚装门', at: [11.6, 11, -31], guess: true },
    { name: '车辆甲板', at: [0, 10.4, -24], inner: true, guess: true, r: 9 }, { name: '八缸低速柴油机', at: [0, 6.4, -51], inner: true, guess: true, r: 6 }, { name: '士兵食堂', at: [-1, 12.6, 4], inner: true, guess: true, r: 6 }, { name: '兵员住舱：三层铺', at: [-1, 9.6, 1], inner: true, guess: true, r: 5 }, { name: '船上医院', at: [-1, 15.4, -22], inner: true, guess: true, r: 5 }, { name: '军械库', at: [-1, 4.4, 0], inner: true, guess: true, r: 5 }, { name: '前货舱：榴弹炮和集装箱', at: [0, 6.4, 40], inner: true, guess: true, r: 8 }, { name: '首侧推器', at: [0, 5, 56], inner: true, guess: true, r: 5 }, { name: '舵机舱', at: [-1, 9.8, -77], inner: true, guess: true, r: 5 }, { name: '双层底油水舱', at: [0, 2.4, 14], inner: true, guess: true, r: 6 }],
  tick(t, n) { const r = n('rad'); if (r) r.rotation.y = t * .5; } } };
