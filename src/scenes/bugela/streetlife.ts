// 布格拉的街面：行人、货摊、停着的车、手推车、三轮、货堆、摄像头杆、垃圾。底层街道拥挤（768 章，转述）；具体摆什么是推测。
// 只在最近一级现算，不占常驻内存。
import { hash3, rng } from '../../shared/noise.ts';
import type { RGB } from '../city/city.ts';
import { folk } from '../city/folk.ts';
import type { Era } from '../city/kit.ts';
import { bench, bikes, cart, goods, patch, stall, trike } from '../city/life.ts';
import { Pen, booth, truck } from '../city/north/kit.ts';
import { C, mx } from '../city/pal.ts';
import { distLine, type P } from '../city/poly.ts';
import { RoadCls } from '../city/site.ts';
import { link } from './link.ts';

const S = 96, CARS: RGB[] = [mx(C.graphite, C.vaultBlue, .25), mx(C.concrete, C.canvas, .3), mx(C.rust, C.graphite, .35, .8), mx(C.alloy, C.graphite, .3), mx(C.olive, C.graphite, .4), mx(C.graphite, C.soil, .2, .8)];
/** 在 busy 大于 0 的地方按九十六米一格登记。busy：0 没人，1 闹市 */
export function streetLife(e: Era, b: [number, number, number, number], busy: (x: number, z: number) => number) {
  for (let i = Math.floor(b[0] / S); i <= b[2] / S; i++) for (let j = Math.floor(b[1] / S); j <= b[3] / S; j++) { const x = (i + .5) * S, z = (j + .5) * S; if (busy(x, z) <= 0) continue;
    e.items.push({ x, z, r: S * .75, min: 3, build(m, _y, lod, gy, lf) {
      const T = link.town?.('bugela'); if (!T) return; const box = { x0: x - S / 2, z0: z - S / 2, x1: x + S / 2, z1: z + S / 2 }, cs = T.cellsIn(box), wide = { x0: box.x0 - 30, z0: box.z0 - 30, x1: box.x1 + 30, z1: box.z1 + 30 }, bl = [...cs.flatMap(c => T.buildings(c)), ...T.s.places.flatMap(p => p.b.x0 < wide.x1 && p.b.x1 > wide.x0 && p.b.z0 < wide.z1 && p.b.z1 > wide.z0 ? p.blds(630) : [])].filter(q => q.x > wide.x0 && q.x < wide.x1 && q.z > wide.z0 && q.z < wide.z1);
      const hit = (px: number, pz: number, r: number) => bl.some(q => { const dx = px - q.x, dz = pz - q.z; return Math.abs(dx * q.ux + dz * q.uz) < q.a + r && Math.abs(-dx * q.uz + dz * q.ux) < q.b + r; }), took: number[] = [], free = (px: number, pz: number, r: number, road = false) => { if (px < box.x0 || px >= box.x1 || pz < box.z0 || pz >= box.z1 || !road && onRoad(px, pz, r * .6) || hit(px, pz, r)) return false; for (let k = 0; k < took.length; k += 3) if (Math.hypot(took[k] - px, took[k + 1] - pz) < took[k + 2] + r) return false; took.push(px, pz, r); return true; };
      const all = [...T.mainRoads(box), ...cs.flatMap(c => T.streets(c))], onRoad = (px: number, pz: number, r: number) => all.some(s => s.hw > 3 && s.cls !== RoadCls.Exp && distLine(s.p as P[], px, pz) < s.hw + r);
      const pen = (px: number, pz: number, a: number) => new Pen(m, lf, lod, gy, px, pz, a), near = lod > 2; const w0 = busy(x, z), most = w0 > .9 ? 46 : w0 > .6 ? 20 : 7; let people = 0, stalls = 0, cars = 0, bits = 0;
      const who = (px: number, pz: number, a: number, sd: number, sit?: number) => { if (people >= most || !free(px, pz, .34)) return; people++; m.frame(0, 0, 0); folk(m, px, gy(px, pz) + .02, pz, a, sd, near && people % 9 === 1 /* 九个里一个用细模，近看有五官，其余是简模 */, sit === undefined ? {} : { sit }); };
      // 名额按格内街道总长摊匀，否则先算到的那条街会把人和摊子占完；窄街的分量是大马路的三倍，底层街道才拥挤
      const wt = (hw: number) => hw > 7 ? .7 : hw > 5 ? 1.2 : 2.1;
      let len = 0, load = 0; for (const st of all) if (st.cls !== RoadCls.Rail && st.cls !== RoadCls.Exp) for (let k = 0; k + 1 < st.p.length; k++) { const [ax, az] = st.p[k], [bx, bz] = st.p[k + 1], L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 4); for (let q = 0; q < n; q++) if (Math.abs(ax + (bx - ax) * (q + .5) / n - x) < S / 2 && Math.abs(az + (bz - az) * (q + .5) / n - z) < S / 2) { len += L / n; load += L / n * wt(st.hw); } }
      const even = Math.min(1, 90 / Math.max(1, len)), share = most * 1.15 / Math.max(8, load);
      for (const st of all) { if (st.cls === RoadCls.Rail || st.cls === RoadCls.Exp) continue; let acc = 0; const p = st.p as P[], crowd = Math.min(.62, share * wt(st.hw)); for (let k = 0; k + 1 < p.length; k++) { const [ax, az] = p[k], [bx, bz] = p[k + 1], L = Math.hypot(bx - ax, bz - az); if (L < .01) continue; const ux = (bx - ax) / L, uz = (bz - az) / L, a = Math.atan2(uz, ux);
        for (let d = 2.4 - acc % 2.4; d < L; d += 2.4) { const cx = ax + ux * d, cz = az + uz * d; if (Math.abs(cx - x) > S / 2 + st.hw + 8 || Math.abs(cz - z) > S / 2 + st.hw + 8) continue; const w1 = busy(cx, cz), w = w1 * even; if (w <= 0) continue; const n = Math.round((acc + d) / 2.4);
          for (const s of [-1, 1]) { const r = rng(Math.floor(hash3(n, s + 3, st.seed) * 1e9)), sd = Math.floor(r() * 65535), t = r(), at = (o: number, along = 0): P => [cx - uz * o * s + ux * along, cz + ux * o * s + uz * along], face = s > 0 ? a : a + Math.PI, big = st.hw > 5;
            if (t < .075 * w) { const q = at(st.hw + (big ? 3 : 1.5)); if (stalls < 2 && free(q[0], q[1], 1.7)) { stalls++; stall(pen(q[0], q[1], face), { w: 1.1 + r() * .6, seed: sd, lit: r() < .7 ? .6 : 0 }); for (let i = 0; i < 2; i++) { const v = at(st.hw + (big ? 1.2 : 0) - r() * .4, (r() - .5) * 2.4); who(v[0], v[1], face + 1.57 + (r() - .5) * .8, sd + i); } const v = at(st.hw + (big ? 4 : 2.6)); who(v[0], v[1], face - 1.57, sd + 9); } }
            else if (t < .15 * w) { const q = at(st.hw + (big ? 1.6 : .7)), k = r(); if (bits < 6 && free(q[0], q[1], 1.1)) { bits++; const g = pen(q[0], q[1], face); if (k < .3) goods(g, 1.6 + r(), sd); else if (k < .5) bikes(g, 2 + (sd & 3), sd); else if (k < .68) cart(g, sd); else if (k < .82) bench(g, sd); else if (k < .9) booth(g, { lit: true, seed: sd & 255 }); else trike(g, sd); } }
            else if (t < .15 * w + .032 && big) { const q = at(st.hw - 1.5); if (cars < (sd & 1 ? 1 : 2) && free(q[0], q[1], 2.3, true)) { cars++; truck(pen(q[0], q[1], s > 0 ? a : a + Math.PI), { kind: r() < .75 ? 'pickup' : 'cargo', c: CARS[sd % 6], load: r() < .5 ? 'crates' : 'canvas', seed: sd & 255 }); } }
            if (r() < crowd * w1) { const q = at(st.hw + (big ? .9 + r() * 4 : -.3 + r() * 1.4), r() * 2); who(q[0], q[1], r() < .82 ? a + (r() < .5 ? 0 : Math.PI) + (r() - .5) * .3 : r() * 6.28, sd + 31); if (r() < .45) { const v = at(st.hw + (big ? 1 + r() * 3 : r()), r() * 2 + .7); who(v[0], v[1], a + (r() - .5) * .4, sd + 32); } }
            if (r() < .1 * w) { const q = at((r() * 2 - 1) * st.hw * .7), v = at(st.hw + .3); patch(pen(q[0], q[1], a), .7 + r() * 1.8, .4 + r() * .7, r() < .5 ? mx(C.asphalt, C.graphite, .35) : mx(C.concrete, C.sand, .3, .75), sd, .135); void v; } } }
        acc += L; } }
    } }); }
}
