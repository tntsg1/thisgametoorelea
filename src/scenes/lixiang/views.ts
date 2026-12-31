// 理想城资料卡里的机位：巨碑、云上天街、轨道站。镜头按“眼睛在哪、看向哪”来写，坐标是城市坐标（公里）和离地高度（米）
import type { World } from '../../../contracts/world.ts';

type Look = [name: string, s0: number, t0: number, y0: number, s1: number, t1: number, y1: number, hour: number];
const at = (s: number, t: number): [number, number] => [(.631 * s + .776 * t) * 1000, (.776 * s - .631 * t) * 1000], deg = 180 / Math.PI;
const LOOKS: Look[] = [
  ['全景', 4.54, 3.35, 1916, 3.2, -.5, 900, 10], ['天街上', 3.27, -1.22, 916, 3.3, -.95, 918, 10], ['天街夜里', 3.36, -1.1, 914, 3.24, -1.24, 896, 20.5], ['碑里的广场', 3.222, -.556, 918, 3.352, -.55, 914, 10],
  ['碑里的轨道站', 3.37, -.7, 304.2, 3.363, -.501, 304.5, 18.3], ['空中停机坪', 3.8, -.62, 1640, 3.35, -.55, 1590, 11], ['从街上抬头看', 2.438, -1.493, 40, 3.151, -1.6, 620, 10], ['全城夜景', 4.54, 3.35, 1916, 3.2, -.5, 900, 20.5],
];
export const LIXIANG_TOURS = [{ at: ['lixiangcheng'], title: '巨碑和云上天街（推测）', note: '书里写这里的大厦像耸立的方尖石碑，从外围到中间越来越高，一直伸进云里。地图按这个推测出 24 座特大的，高 1180 到 2560 米；洞里是轨道站、天街和停机坪。天街宽 80 米，离地 912 米；列车一节 25 米，可以拿来比大小。',
  list: LOOKS.map(([name, s0, t0, y0, s1, t1, y1, hour]) => ({ name, go(w: World) {
    if (w.chapter < 391) w.setChapter(420); w.set({ hour, weather: 'clear' }); const a = at(s0, t0), b = at(s1, t1), dx = b[0] - a[0], dz = b[1] - a[1], h = Math.hypot(dx, dz);
    void w.flyTo({ siteKey: 'lixiang:', x: b[0], z: b[1], y: y1, distance: Math.hypot(h, y0 - y1), tilt: Math.atan2(h, y0 - y1) * deg, heading: Math.atan2(dx, -dz) * deg }); } })) }];
