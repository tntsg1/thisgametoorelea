// 清泉市市中心样板的机位：资料卡里一排按钮，点一下切到对应的年代和时刻，飞到那里。
import type { World } from '../../../contracts/world.ts';
import { bow, place } from '../city/sites/qingquan/core/form.ts';

/** 沿街的位置、离中线多远、离地多高；先是镜头，后是看的地方。中线跟着楼一起弯 */
export interface View { name: string; from: [number, number, number]; to: [number, number, number]; ch: number; hour: number }
export const VIEWS: View[] = [
  { name: '总览', from: [900, 1000, 1500], to: [-40, -20, 560], ch: -2, hour: 16 },
  { name: '车流峡谷', from: [-60, -100, 430], to: [240, -100, 380], ch: -2, hour: 15 },
  { name: '停靠口', from: [-20, -88, 318], to: [14, -66, 303], ch: -2, hour: 15 },
  { name: '花园峡谷', from: [-125, 12, 420], to: [100, -10, 330], ch: -2, hour: 15 },
  { name: '超市', from: [24, -46, 307], to: [8, 4, 303], ch: -2, hour: 15 },
  { name: '入夜', from: [900, 1000, 1500], to: [-40, -20, 560], ch: -2, hour: 18.8 },
  { name: '两百年后', from: [-60, -100, 170], to: [240, -100, 150], ch: 85, hour: 15 },
];
export function target(v: View) {
  const at = ([s, c]: number[]) => place(s, c + bow(s)), a = at(v.from), b = at(v.to), dx = b[0] - a[0], dz = b[1] - a[1], w = Math.hypot(dx, dz), h = v.from[2] - v.to[2];
  return { siteKey: 'qingquan:', x: b[0], z: b[1], y: v.to[2], distance: Math.hypot(w, h), tilt: Math.atan2(w, h) * 57.29578, heading: Math.atan2(dx, -dz) * 57.29578 };
}
export const look = (w: World, v: View) => { w.setChapter(v.ch); w.set({ hour: v.hour, weather: 'clear' }); void w.flyTo(target(v)); };
