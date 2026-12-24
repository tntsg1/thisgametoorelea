// 给每座能看内部的楼找一个从外面看不被邻楼挡住的机位，写进 src/vaults/outside.json。楼群或剖面模型的位置改了以后重跑：node tools/outside.mjs
import { writeFileSync } from 'node:fs';
import { spot } from '../src/atlas/places.ts';
import { SITES } from '../src/scenes/city/sites/index.ts';
import { town } from '../src/scenes/city/town.ts';
import { anchorAt } from '../src/shared/geo.ts';
import { SPECS } from '../src/vaults/view.ts';
interface B { x: number; z: number; ux: number; uz: number; a: number; b: number; h: number; y?: number }
const D = Math.PI / 180, S = 120, grids = new Map<string, Map<string, B[]> | undefined>(), out: Record<string, number[]> = {};
const grid = (key: string, x: number, z: number) => { const d = SITES.find(q => (anchorAt(q.id, 630)?.site.key ?? '') === key || key === q.id + ':'); const id = d?.id ?? { 'll:120.9,30.1': 'yunxia', 'll:121.9,32.7': 'yunshang', 'll:117.55,31.95': 'yongdong', 'll:122.55,31.2': 'yjind1' }[key]; if (!id) return; if (!grids.has(id)) { const G = new Map<string, B[]>(), T = town(id); for (const c of T.cells()) for (const b of T.buildings(c) as unknown as B[]) { const r = Math.hypot(b.a, b.b); for (let i = Math.floor((b.x - r) / S); i <= Math.floor((b.x + r) / S); i++) for (let j = Math.floor((b.z - r) / S); j <= Math.floor((b.z + r) / S); j++) { const k = i + ',' + j; (G.get(k) ?? G.set(k, []).get(k)!).push(b); } } grids.set(id, G); } void x; void z; return grids.get(id); };
for (const s of SPECS) {
  const T = s.tower; if (!T) continue; const a = anchorAt(s.anchor, s.when ?? 630) ?? spot(s.anchor, s.when ?? 630); if (!a) continue; const X = s.at?.x ?? a.x, Z = s.at?.z ?? a.z, G = grid(a.site.key, X, Z), top = T.top, R = Math.max(T.a, T.b), turn = (s.turn ?? 0) / D, reach = Math.max(top * .56, R * .82);
  const hit = (x: number, y: number, z: number, own: number) => { for (const b of G?.get(Math.floor(x / S) + ',' + Math.floor(z / S)) ?? []) { if (y > (b.y ?? 0) + b.h || Math.hypot(b.x - X, b.z - Z) < own) continue; const dx = x - b.x, dz = z - b.z; if (Math.abs(dx * b.ux + dz * b.uz) < b.a + 5 && Math.abs(dz * b.ux - dx * b.uz) < b.b + 5) return true; } return false; };
  let best: { s: number; v: number[]; ok: number } | undefined; const y0 = top * .48;
  for (const far of [2.75, 3.3, 2.3]) for (const tilt of [78, 74, 70, 66, 62, 57, 52, 46]) for (let hd = 0; hd < 360; hd += 10) { const d = reach * far + 30, h = hd * D, t = tilt * D, cx = X - Math.sin(h) * Math.sin(t) * d, cz = Z + Math.cos(h) * Math.sin(t) * d, cy = y0 + Math.cos(t) * d; if (hit(cx, cy, cz, 0) || hit(cx, cy - 12, cz, 0)) continue; let ok = 0, n = 0;
    for (const f of [.08, .22, .36, .5, .64, .78, .94]) for (const w of [-.7, 0, .7]) { n++; const W = w * R, tx = X + Math.cos(h) * W, tz = Z + Math.sin(h) * W, ty = top * f, L = Math.hypot(tx - cx, ty - cy, tz - cz), m = Math.max(4, Math.ceil(L / 12)); let bad = false; for (let i = 1; i < m && !bad; i++) { const k = i / m; bad = hit(cx + (tx - cx) * k, cy + (ty - cy) * k, cz + (tz - cz) * k, R * 1.05); } if (!bad) ok++; }
    const off = Math.abs(((hd - turn + 540) % 360) - 180), v = ok / n - off / 180 * .12 - Math.abs(tilt - (top > R ? 74 : 60)) / 40 * .3 - (far !== 2.75 ? .03 : 0); if (!best || v > best.s) best = { s: v, ok: ok / n, v: [Math.round(y0), Math.round(d), tilt, hd] }; }
  if (!best) { console.log(s.id, '没有合适的机位'); continue; } out[s.id] = best.v; console.log(s.id.padEnd(10), '看得见', best.ok.toFixed(2), 'y 距离 俯角 朝向', best.v.join(' '), G ? '' : '（没有楼房记录）');
}
writeFileSync('src/vaults/outside.json', '{\n' + Object.entries(out).map(([k, v]) => `  "${k}": ${JSON.stringify(v)}`).join(',\n') + '\n}\n');
