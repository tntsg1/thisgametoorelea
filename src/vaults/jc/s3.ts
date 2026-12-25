// 教堂的地下室和隧道。几何：B1、B2 都在 c1.ts，砖石和土洞的零件在 stone.ts。
// 写到的：松果木农庄的教堂有地下室，连着通往外面的隧道（583）。
// 推测的：地下室的深度和布置，隧道多长、往哪边走、出口在哪里。教堂离东墙约二百三十米，隧道就往东墙外的果园走，中间省略了一百三十多米不画。
// 教堂的场地写法见 scenes/city/sites/qidian/old.ts：中心在农庄坐标 (402, −236)，长厅半长 17、半宽 7.6，方塔在西头。这里的原点往东挪了 48 米。
import { deep, type Storey } from '../hy/deep.ts';
import type { R4 } from './kit.ts';
/** 松果木农庄的场地：坐标表把农庄挂在锦河市名下，剖面要用农庄自己的坐标 */ const SITE = 'll:107.85,26.35';
const ANG = .14, at = (s: number, t: number): [number, number] => [Math.cos(ANG) * s - Math.sin(ANG) * t, Math.sin(ANG) * s + Math.cos(ANG) * t], C0 = at(450, -236);
/** 地下室的内框 */ export const K3: R4 = [-64.4, -6.8, -32, 6.8];
export const Y = { B1: -4.6, B2: -9.8 }, H = { B1: 3.5, B2: 2.3 };
/** 隧道的两段：砖砌的一段从地下室出来，土洞的一段通到出口；中间断开 */ export const T1: number[][] = [[-23.4, 0, 3], [-18, 0, 3.2], [-12, 0, 3], [-6.3, 0, 2.25], [-4.9, 0, 2], [0, 0, 1], [6, 0, .2], [12, 0, 0], [17, 0, .4]], T2: number[][] = [[29, 0, 1.4], [34, 0, .6], [39, 0, -.8], [44, 0, -2.2], [49, 0, -2.8], [54, 0, -2.6], [58.3, 0, -2]], WT = 2;
/** 藏身的小间、出口的竖井 */ export const DEN: R4 = [-9.6, -6.4, -1.6, -1.2], EXIT: R4 = [58.4, -4.6, 63.6, .6];
/** 教堂还在用的时候；城改名以后没人用（推测） */ export const USED: [number, number] = [-1e9, 613], SHUT: [number, number] = [614, 1e9];
const LIT: [number, number][] = [[-1e9, 583], [614, 620]];
const near = (P: number[][], x: number, z: number): number => { let d = 1e9; for (let i = 0; i + 1 < P.length; i++) { const [a, , b] = P[i], [c, , e] = P[i + 1], t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (e - b)) / ((c - a) ** 2 + (e - b) ** 2))); d = Math.min(d, Math.hypot(x - a - (c - a) * t, z - b - (e - b) * t)); } return d; }, inR = ([a, b, c, d]: R4, x: number, z: number) => x > a && x < c && z > b && z < d;
const F: Storey[] = [
  { tag: 'B1', name: 'B1 教堂地下室', y: Y.B1, h: H.B1, A: 72, B: 8, step: .3, up: .3, say: '松果木农庄的教堂（第 583 章）', lit: LIT, look: { x: -48, z: 0, d: 40, tilt: 50 }, pit: [-77, -13, -25, 13], zones: [{ x0: -73, z0: -8, w: 42, d: 16, h: 4.9 }],
    about: '方塔里一道石阶下到地下室（第 583 章）。拱顶下面摆着旧长椅，墙边堆着蜡烛、圣诗本和冬天的土豆，东头是给楼上长厅送暖气的锅炉。锅炉后面的砖墙上有一扇矮门，平常被柴火垛挡着，门后就是隧道。地下室里有什么、门藏在哪里是推测。',
    rooms: [['塔里下来的石阶', -68, 0], ['储藏间', -60, 0], ['拱顶下的小礼拜堂', -48.6, 0], ['锅炉房', -37, -3], ['通隧道的矮门', -33.4, 3]] },
  { tag: 'B2', name: 'B2 隧道', y: Y.B2, h: H.B2, A: 64, B: 7, step: 7, say: '通到围墙外面（第 583 章）', lit: LIT, amb: .03, look: { x: 16, z: 0, d: 78, tilt: 48 }, pit: [-38, -13, 70, 11], zones: [{ x0: -33.4, z0: -7.4, w: 98.4, d: 13.2, h: 9.8, cv: .55 }],
    about: '隧道从地下室通到外面（第 583 章）。前一段是砖砌的，后一段是土洞，每隔两米立一副木支撑，顶上拉着一串灯泡。旁边挖了一间小屋，放着几张铺，够躲几天。出口在东墙外果园的水泵房里，掀开地板就到地面。长度、方向和出口是推测；教堂离东墙二百三十米，中间有一百三十多米没有画。',
    rooms: [['下隧道的台阶', -27.4, 3], ['砖砌的一段', -14, 3], ['藏身的小间', -5.6, -4], ['省略一百三十多米', 23, 1], ['土洞', 42, -2], ['出口竖井', 61, -2]] },
];
export const S3 = deep({
  id: 'jiaotang', anchor: 'songguo_manor', title: '教堂地下室和隧道', sub: '松果木农庄 · 从教堂通到围墙外', big: .9, front: true, entry: [-72, 0],
  at: { x: C0[0], z: C0[1], ground: C0, key: SITE }, turn: ANG, floors: F, look: { x: -5, y: -6, z: 0, d: 100, tilt: 52, heading: 0 }, pit: [-78, -14, 71, 14], reach: 92, over: 40, auto: [10, 38],
  within: (t, x, y, z) => t === 'B1' ? inR(K3, x, z) || x > -72.4 && x < -64 && Math.abs(z) < 1.4 : near(T1, x, z) < WT / 2 || near(T2, x, z) < WT / 2 || inR(DEN, x, z) || inR([-6.3, DEN[3] - .1, -4.9, 1.4], x, z) || inR(EXIT, x, z) || x > -32.4 && x < -23 && Math.abs(z - 3) < 1.1 && y < 8,
  solids: [{ lv: 1, y0: Y.B1 - .5, y1: Y.B1 + H.B1 + .8, b: [K3[0] - 1, K3[1] - 1, K3[2] + 1, K3[3] + 1] }, { lv: 2, y0: Y.B2 - .5, y1: Y.B2 + H.B2 + .6, b: [-31, -7, 19, 5] }, { lv: 2, y0: Y.B2 - .5, y1: Y.B2 + H.B2 + .6, b: [28, -5.4, 64.4, 3] }], label: { B2: [42, -2] },
  note: '教堂有地下室、连着通往外面的隧道按第 583 章；深度、布置、隧道的长度和方向、出口在哪里是推测。',
});
