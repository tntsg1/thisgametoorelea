// 柳溪镇的地面：沙滩、沙丘、溪岸、老水塘、田和街边踩实的沙土。真实地形只有缓坡，沙丘和溪是推测。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { bank } from '../../course.ts';
import { FIELDS, HOLD, brookAt, brookD, clamp, inland, mix, oldD, outD, sdPoly, shape, smooth, streetD, wn } from './plan.ts';

/** 溪岸哪一段是石砌的：镇子里面 */ const stoneAt = (x: number, d: number): number => x > -480 && x < 330 && d > -40 ? 1 : 0;
/** 旧公路过溪的地方填成一道路堤，水从涵洞里走 */ const bund = (x: number, z: number): number => smooth(8, 4.4, oldD(x, z));
export const plain = (x: number, z: number): number => { const h = Math.max(.4, shape(x, z)), b = brookD(x, z) < 26 ? brookAt(x, z) : undefined; return b && b.lv > .04 ? Math.max(h, b.lv + 1.1) : h; };
export function ground(x: number, z: number, g: Ground): void {
  let h = shape(x, z); const d = inland(x, z), n = wn(x, z, 46, 888), n2 = wn(x, z, 15, 889), b = brookAt(x, z); g.water = -Infinity; g.veg = 0; g.surfW = 1;
  if (d < 1 && !(b && b.d < 30)) { g.h = h; g.surf = h < -.4 ? Surf.Seabed : Surf.Sand; return; }
  if (d < 40 + 5 * n) g.surf = Surf.Sand; /* 沙丘上长着草，踩出来的地方露沙 */ else if (d < 74 + 8 * n) { g.surf = n2 + .5 * n > .12 ? Surf.Grass : Surf.Sand; g.surfW = .8; g.veg = .16; }
  else { const s = streetD(x, z), town = smooth(30, 9, s + 9 * n2 + 7 * n), out = smooth(-120, -10, sdPoly(HOLD, x, z)); g.veg = mix(.5 + .3 * n, .06, town); g.surf = Surf.Auto; g.surfW = 0; /* 房前屋后是踩实的沙土，往外慢慢变成草地 */ if (town > .12) { g.surf = n2 > .3 ? Surf.Dirt : Surf.Sand; g.surfW = .86 * smooth(.12, .7, town); } else { /* 溪边水气足，草是绿的，离溪越远越接近外面的颜色 */ const wet = (1 - out) * smooth(260, 60, Math.min(brookD(x, z), d) + 60 * wn(x, z, 210, 890)); g.surf = n > .42 ? Surf.Dirt : Surf.Grass; g.surfW = (n > .42 ? .5 * smooth(.42, .6, n) : .62) * Math.max(wet, .25 * (1 - out)); } if (s < 5) { g.veg = 0; g.surf = Surf.Sand; g.surfW = .9; } }
  if (oldD(x, z) < 7 || outD(x, z) < 5) g.veg = Math.min(g.veg, .05);
  if (b && b.d < 34) {
    const up = bund(x, z); if (up > .02 && b.lv > .5 && b.d < 14) { const y = Math.max(h, b.lv + 1.35); if (up > .96 || b.d > 6) { g.h = mix(h, y, up); g.surf = Surf.Gravel; g.surfW = .8; g.veg = .04; return; } h = mix(h, y, up); }
    const pond = b.hw > 40, st = pond ? 0 : stoneAt(x, b.d); if (d > 16) { h = bank(h, b.lv < .04 ? { ...b, lv: .04 } : b, pond ? 9 : st ? 1.7 : 6, g, 0); if (st && b.d > 0 && b.d < 3) { g.surf = Surf.Dirt; g.surfW = .9; g.veg = 0; } } else { /* 出海口：水面就是海面。里面的小湾是静水 */ if (b.d < 0) { h = Math.min(h, -Math.min(2.1, .25 - b.d * .22)); g.surf = Surf.Mud; g.surfW = 1; g.veg = 0; } else { const w = d < 46 ? 13 : 1.8, k = smooth(0, w, b.d); h = Math.min(h, mix(-.1, Math.max(h, .3), k)); if (b.d < w * .7) { g.surf = d < 46 ? Surf.Sand : Surf.Dirt; g.surfW = .9; g.veg = 0; } } }
    if (pond && b.d > 0 && b.d < 14) { g.veg = .3; g.surf = Surf.Grass; g.surfW = .7; }
  }
  g.h = h;
}
export { FIELDS, clamp };
