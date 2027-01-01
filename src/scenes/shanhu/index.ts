// 珊瑚城会动、会发光的部分：玻璃罩、水下的灯、海豚号、鱼群和气泡。不会动的房子、管道、停泊站是手工场地 src/scenes/city/sites/shanhu/。
// 由 src/scenes/index.ts 带着，和城市共用一套材质。离得近才建，走远全部释放。
import type { SeaGroup, SeaLamp, World } from '../../../contracts/world.ts';
import type { CityMaterial } from '../city/material.ts';
import { bulb } from '../city/sites/shanhu/form.ts';
import { DOCK, DOCK_ON, DOMES, HUES, SITE, T, YARD, YARD_ON, bed, broken, lit } from '../city/sites/shanhu/plan.ts';
import { Flow, PORT } from './flow.ts';
import { Glass } from './glass.ts';
import { SeaLife } from './life.ts';
import { Posts } from './posts.ts';
import { Subs } from './subs.ts';

/** 多近才有灯、多近才建模型（米） */ const LAMPS = 32000, BODY = 9000;
/** 每盏灯在哪一章亮 */
interface Lit { g: SeaGroup; on: (ch: number) => number }
function lamps(w: World): Lit[] {
  const out: Lit[] = [], add = (q: SeaLamp[], x: number, z: number, on: Lit['on']) => out.push({ g: w.seaLights(q, SITE, x, bed(x, z), z), on });
  /* 一座亮着的穹顶合成一盏，颜色是窗户的暖白掺上这一座自己的灯色。放在球心偏上，脚下的海床和旁边的管道才照得到 */
  for (const d of DOMES) { const B = bulb(d.R), h = HUES[d.hue], c = [1, .86, .66].map((v, i) => v * .25 + h[i] * .75), m = Math.max(...c); add([{ x: 0, y: B.c + d.R * .35, z: 0, r: d.R, I: .22 * d.R * d.R, c: c.map(v => v / m) as [number, number, number] }], d.x, d.z, ch => lit(d, ch) && !broken(d, ch) ? 1 : 0); }
  const hall = (h: { x: number; z: number; a: number; r: number }, c: [number, number, number], from: number) => add([-.6, 0, .6].map(k => ({ x: h.a * k, y: h.r * .9, z: 0, r: h.r, I: 420, c })), h.x, h.z, ch => ch < T.off || ch >= from ? 1 : 0); hall(DOCK, [.86, .95, 1], DOCK_ON); hall(YARD, [1, .8, .55], YARD_ON);
  /* 中央广场四面荧光屏的光从穹顶尖上直冲海面（723） */ add([{ x: 0, y: bulb(140).c, z: 0, r: 125, I: 24000, c: [.55, .95, 1], dir: [0, 1, 0], half: 21 }], 0, 0, ch => ch < T.off || ch >= T.full ? 1 : ch >= T.half ? .5 : ch >= T.fifth ? .2 : 0); return out;
}
export class Shanhu {
  private lights: Lit[] = []; private glass?: Glass; private life?: SeaLife; private subs?: Subs; private flow: Flow; /** 薯条港海床上的涡轮阵 */ private port: Flow; private posts: Posts;
  constructor(private w: World, private mat: CityMaterial) { this.flow = new Flow(w, mat); this.port = new Flow(w, mat, PORT); this.posts = new Posts(w, mat); }
  update(dt: number) {
    const w = this.w, c = w.camera, p = w.site(SITE).toLocal(c.pos), D = Math.hypot(p[0], p[1], p[2]), under = c.alt < 0; this.flow.update(dt); this.port.update(dt); this.posts.update();
    if (D < LAMPS !== this.lights.length > 0) { if (D < LAMPS) { this.lights = lamps(w); this.power(w.chapter); } else { for (const l of this.lights) l.g.dispose(); this.lights = []; } }
    if (D < BODY && !this.glass) { this.glass = new Glass(w); this.life = new SeaLife(w); this.subs = new Subs(w, this.mat); } else if (D > BODY * 1.4 && this.glass) this.drop(); if (!this.glass) return; this.glass.update(p, under); this.life!.update(p, under); this.subs!.update(p, under, dt);
  }
  private power(ch: number) { for (const l of this.lights) { const v = l.on(ch); l.g.on = v > 0; l.g.gain = v; } }
  setChapter(ch: number) { this.power(ch); this.glass?.chapter(ch); this.life?.chapter(ch); }
  private drop() { this.glass?.dispose(); this.life?.dispose(); this.subs?.dispose(); this.glass = this.life = this.subs = undefined; }
  stats() { return { 玻璃: this.glass?.tris ?? 0, 鱼: this.life?.shown ?? 0, 海豚号: this.subs?.shown ?? 0, 洋流发电站: this.flow.shown + this.port.shown, 科考船: this.posts.shown, shanhuBytes: this.flow.bytes + this.port.bytes + this.posts.bytes + (this.glass?.bytes ?? 0) + (this.life?.bytes ?? 0) + (this.subs?.bytes ?? 0) }; }
  dispose() { this.drop(); this.flow.dispose(); this.port.dispose(); this.posts.dispose(); for (const l of this.lights) l.g.dispose(); this.lights = []; }
}
