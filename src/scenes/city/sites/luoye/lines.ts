// 场地里的正线：东边从瑞谷市接过来，跨溪谷上高架；西边沿岭脚去沙漠。517 通车；712 以后加去佩特拉要塞的车次；986 车排着队走。
import { place, type Era, type Place } from '../../kit.ts';
import { offsetLine } from '../../poly.ts';
import type { CarKind } from '../../../land/cars.ts';
import { DUST, HUE, MC, SLAB, Site, T, consist, mix, mx, track, type P } from './lib.ts';
import { RAIL_E, RAIL_W, T as C, grown, onDeck, ordAt, type Rail } from './plan.ts';

const xy = (R: Rail[]): P[] => R.map(q => [q[0], q[1]]), band = (R: Rail[]): P[] => { const p = xy(R).filter((_, i) => i % 3 === 0 || i === R.length - 1); return [...offsetLine(p, 17), ...offsetLine(p, -17).reverse()]; };
/** 线路旁的电线杆：每 48 米一根，两层横担，近处看得到瓷瓶；高架上立在挡墙外面 */
function wires(e: Era, R: Rail[], side: 'e' | 'w') {
  let d = 0; const at: { x: number; z: number; y: number; a: number; deck: boolean }[] = []; for (let i = 1; i < R.length; i++) { const [x0, z0] = R[i - 1], [x, z, y] = R[i], l = Math.hypot(x - x0, z - z0); d += l; if (d < 47) continue; d = 0; at.push({ x, z, y, a: Math.atan2(z - z0, x - x0), deck: onDeck((x + x0) / 2, side) }); }
  at.forEach((q, i) => { if (q.deck) return; const n = at[i + 1], S = new Site(e, [q.x, q.z], q.a); S.put(0, -6.2, 0, 26, 1, p => { const m = p.f(); m.mat('plain', 'bark', T.log, { seed: i, wear: .7 }); m.limb([[0, -.8, 0], [0, 8.4, 0]], [.15, .1], p.lod > 2 ? 8 : 4, true); for (const y of [7.2, 7.9]) m.box(0, y, 0, .05, y + .12, .95, { bottom: true }); if (p.lod < 2) return; m.mat('plain', 'concrete', HUE.white); for (const y of [7.32, 8.02]) for (const t of [-.8, -.4, .4, .8]) m.tube(0, y, t, .04, y + .14, .03, 5); if (!n || n.deck) return; m.mat('metal', 'rust', HUE.dark); const c = Math.cos(q.a), s = Math.sin(q.a), nx = n.x + Math.sin(n.a) * 6.2, nz = n.z - Math.cos(n.a) * 6.2, o = S.w(0, -6.2), L = (nx - o[0]) * c + (nz - o[1]) * s, K = (nz - o[1]) * c - (nx - o[0]) * s, dy = p.h(L, K); for (const y of [7.46, 8.16]) for (const t of [-.8, -.4, .4, .8]) for (let k = 0; k < 4; k++) { const f = (u: number) => [L * u, y + dy * u - 4 * u * (1 - u) * .7, t + K * u]; m.bar(f(k / 4), f((k + 1) / 4), .02); } }); });
}
/** 穿城的一段：两边一道水泥矮墙，墙里是碎石和煤灰，街道到墙跟前为止 */
function walls(e: Era, R: Rail[], side: 'e' | 'w', far: number) {
  const N = R.length; for (let i = 1; i < N; i++) { const [x0, z0] = R[i - 1], [x, z] = R[i], cx = (x + x0) / 2, cz = (z + z0) / 2, l = Math.hypot(x - x0, z - z0); if (onDeck(cx, side) || ordAt(cx, cz) > far) continue; const S = new Site(e, [cx, cz], Math.atan2(z - z0, x - x0)), h = l / 2 + .6; S.area([[-h, -15.5], [h, -15.5], [h, 15.5], [-h, 15.5]], mx(DUST, MC.asphalt, .3, .95), .92); for (const q of [-1, 1]) S.put(0, q * 13.4, 0, l / 2 + 1, 1, p => { const m = p.f(); m.mat('plain', 'concrete_panel', SLAB, { seed: i & 255, wear: .55 }); const a = p.h(-h, 0), b = p.h(h, 0); m.bar([-h, a + .7, 0], [h, b + .7, 0], .16, 2.2); if (p.lod > 1) { m.mat('plain', 'concrete_worn', SLAB); for (let k = 0; k < 5; k++) { const u = -h + (k + .5) * h * .4; m.box(u, mix(a, b, (u + h) / 2 / h) - .5, 0, .14, mix(a, b, (u + h) / 2 / h) + 1.95, .14); } } }); }
}
const many = (k: CarKind[], n: number): CarKind[] => Array.from({ length: n }, (_, i) => k[(i * 7 + (i >> 2)) % k.length]);
function line(R: Rail[], side: 'e' | 'w', ch: number, e: Era) {
  if (ch < C.rail) return; track(e, R, { deck: x => onDeck(x, side) }); wires(e, R, side); walls(e, R, side, grown(ch) - 20); const hub = ch >= C.hub, big = ch >= C.boom;
  if (side === 'e') { consist(e, R, 1150, ['loco', 'loco', ...many(['coal', 'box', 'box'], big ? 34 : 14)], 1); if (hub) consist(e, R, 3300, ['loco', 'loco', ...many(['box', 'flat', 'tank'], 38)], 1); if (hub) consist(e, R, 2250, ['loco', ...many(['coach'], 12)], 1); }
  else { consist(e, R, 2100, ['loco', 'loco', ...many(['flat', 'box', 'tank', 'box'], big ? 30 : 12)], -1); if (hub) consist(e, R, 500, ['loco', 'loco', ...many(['flat', 'box'], 36)], -1); if (ch >= C.petra) consist(e, R, 3600, ['loco', ...many(['coach', 'box', 'box'], 16)], -1); }
}
export const rails: Place[] = [place('ly:line-e', band(RAIL_E), [C.rail, C.trade, C.boom, C.petra, 800, C.million, C.hub], (ch, e) => line(RAIL_E, 'e', ch, e)), place('ly:line-w', band(RAIL_W), [C.rail, C.trade, C.boom, C.petra, 800, C.million, C.hub], (ch, e) => line(RAIL_W, 'w', ch, e))];
