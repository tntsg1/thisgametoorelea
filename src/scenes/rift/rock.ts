// 岩壁网格：地形是水平投影的格子，近处的陡崖只能靠自己的网格。位置都取自 plan.ts，和地形同一条剖面，只在此基础上往外添岩层的凸凹。
// 往外添的量恒为正，地形又统一往里退一点，所以地形不会从岩面里戳出来。
import { G, clamp, gnoise3, mix, rng, smooth } from '../../shared/noise.ts';
import { skyAtY, type Out, type Rock } from './kit.ts';
import { A0, ABYSS, GATE, TH, TW, WALL, Y0, YWALL, AB0, AB1, BANDS, CITY, DEEP, RIM, YARD, FALLS, abyss, bands, bedY, bite, fault, footA, fromAxis, frontW, frontX, jawY, rimA, talus, unbands } from './plan.ts';

/** 岩面网格的坐标原点按 1024 米对齐，着色器里的噪声每 1024 米一循环，块与块之间才接得上 */
export const snap = (v: number) => Math.round(v / 1024) * 1024;
/** 塬边往里多铺的宽度：地形在崖顶往里让出的米数随远近变，这一条要盖得住 */
const STRIP = [640, 210, 80, 44];
const STEP = [60, 18, 6.5, 2.4], P = { x: 0, y: 0, z: 0, ao: 1 }; type Fn = (u: number, v: number) => void;
const n3 = (x: number, y: number, z: number) => { gnoise3(x, y, z); return G.v; };
/** 岩层凸凹（米，恒为正）：一层层厚薄不等的出檐，加上节理和碎块；q 是格距，比格距细的不算 */
export function crag(x: number, y: number, z: number, q: number): number {
  const w = n3(x / 210, y / 160, z / 210) * 9, h = (y + w) / 8.6, i = Math.floor(h), f = h - i, a = n3(i * 7.3, x / 190, z / 190), b = n3(i * 7.3 + 7.3, x / 190, z / 190); let d = 2.6 + 2.4 * mix(a, b, smooth(.72, .98, f)) + (1 - f) * .5; // 每层八九米厚，层与层之间突然进出
  d += 3.2 * n3(x / 46, y / 70, z / 46); if (q < 12) d += 1.5 * n3(x / 17, y / 21, z / 17) + 1.3 * Math.abs(n3(x / 9, y / 40, z / 9)); if (q < 4) d += .65 * n3(x / 5.2, y / 4.1, z / 5.2) + .3 * n3(x / 2.1, y / 1.8, z / 2.1); return Math.max(0, d + 1.2);
}
/** nu × nv 格的曲面。fn 把 (u,v) 处的坐标写进 P；四周多算一圈，块边的法线才一致 */
function sheet(o: Out, nu: number, nv: number, fn: Fn, flip: boolean) {
  const W = nu + 3, H = nv + 3, q = new Float64Array(W * H * 3), a = new Float32Array(W * H), cx = o.m.cx, cz = o.m.cz, ox = snap(cx), oz = snap(cz); for (let j = 0, k = 0; j < H; j++) for (let i = 0; i < W; i++, k++) { fn((i - 1) / nu, (j - 1) / nv); q[k * 3] = P.x; q[k * 3 + 1] = P.y; q[k * 3 + 2] = P.z; a[k] = P.ao; }
  const V = (nu + 1) * (nv + 1), N = V + 2 * (nv + 1), pos = new Float32Array(N * 3), nor = new Int8Array(N * 4), ni = (nu + 2) * nv * 6, idx = N > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), s = flip ? -1 : 1, deep = STEP[o.lod] * 1.3;
  for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) { const c = (j + 1) * W + i + 1, l = (c - 1) * 3, r = (c + 1) * 3, d = (c - W) * 3, u = (c + W) * 3, ax = q[r] - q[l], ay = q[r + 1] - q[l + 1], az = q[r + 2] - q[l + 2], bx = q[u] - q[d], by = q[u + 1] - q[d + 1], bz = q[u + 2] - q[d + 2]; let nx = (ay * bz - az * by) * s, ny = (az * bx - ax * bz) * s, nz = (ax * by - ay * bx) * s; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
    const X = q[c * 3], Z = q[c * 3 + 2]; pos[k * 3] = X - ox; pos[k * 3 + 1] = q[c * 3 + 1] - ((X - cx) ** 2 + (Z - cz) ** 2) / 12742000; pos[k * 3 + 2] = Z - oz; if (o.inset) { pos[k * 3] -= nx * o.inset; pos[k * 3 + 1] -= ny * o.inset; pos[k * 3 + 2] -= nz * o.inset; } nor[k * 4] = nx * 127; nor[k * 4 + 1] = ny * 127; nor[k * 4 + 2] = nz * 127; nor[k * 4 + 3] = Math.max(0, Math.min(127, Math.round(Math.sqrt(a[c]) * 127))); }
  let n = 0; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const A = j * (nu + 1) + i, B = A + 1, C = A + nu + 1, D = C + 1; if (flip) { idx[n++] = A; idx[n++] = C; idx[n++] = B; idx[n++] = B; idx[n++] = C; idx[n++] = D; } else { idx[n++] = A; idx[n++] = B; idx[n++] = C; idx[n++] = B; idx[n++] = D; idx[n++] = C; } }
  // 两侧各接一条往岩体里收的裙边：相邻两块精细程度不同，接缝处不露空
  for (let e = 0; e < 2; e++) for (let j = 0; j <= nv; j++) { const c = j * (nu + 1) + (e ? nu : 0), k = V + e * (nv + 1) + j; for (let q = 0; q < 3; q++) pos[k * 3 + q] = pos[c * 3 + q] - nor[c * 4 + q] / 127 * deep; for (let q = 0; q < 4; q++) nor[k * 4 + q] = nor[c * 4 + q]; if (j === nv) continue; const E = c, F = c + nu + 1, I = k, J = k + 1, w = (e === 1) !== flip; if (w) { idx[n++] = I; idx[n++] = J; idx[n++] = E; idx[n++] = E; idx[n++] = J; idx[n++] = F; } else { idx[n++] = I; idx[n++] = E; idx[n++] = J; idx[n++] = E; idx[n++] = F; idx[n++] = J; } }
  o.rock.push({ pos, nor, idx: idx as Uint32Array });
}
/** 剖面按弧长取点：陡壁和缓坡都有足够的格子 */
const ARC = (() => { const a: [number, number][] = [[0, 0]]; let L = 0; for (let i = 1; i < BANDS.length; i++) { L += Math.hypot((BANDS[i][0] - BANDS[i - 1][0]) * 710, (BANDS[i][1] - BANDS[i - 1][1]) * 560); a.push([L, BANDS[i][0]]); } return a.map(q => [q[0] / L, q[1]] as [number, number]); })(), arcLen = 1080;
const tau = (v: number) => { if (v <= 0) return v * .1; if (v >= 1) return 1 + (v - 1) * .1; let i = 1; while (ARC[i][0] < v) i++; const [a, p] = ARC[i - 1], [b, q] = ARC[i]; return p + (q - p) * (v - a) / (b - a); };

/** 天然段崖面在海拔 y 处离谷轴多远（不含岩层的细碎出檐），栈道贴着它走 */
export function faceA(s: number, side: number, y: number): number { const b = bedY(s), t = unbands((y - b) / (RIM - b)); return mix(footA(s, side), rimA(s, side), t - fault(s, t, side)) + bite(s, t, side); }
/** 天然段一侧：从深渊边的石台、岩壁，到塬边 */
export function wall(o: Out, side: number, s0: number, s1: number) {
  const d = STEP[o.lod], nu = Math.max(2, Math.round((s1 - s0) / d)), nf = Math.max(2, Math.round(170 / d / 1.6)), nw = Math.round(arcLen / d), nt = o.lod ? 3 : 3, nv = nf + nw + nt, strip = STRIP[o.lod], drop = STEP[o.lod] * .5 + 5;
  sheet(o, nu, nv, (u, v) => {
    const s = s0 + (s1 - s0) * u, j = v * nv, f = footA(s, side), r = rimA(s, side), bed = bedY(s); let a: number, y: number, ao: number;
    if (j < nf) { const w = abyss(s, side), e = Math.max(w - 1, 4), k = Math.max(0, j / nf); a = mix(e, f, k); y = bed + 1.6 * n3(s / 23, a / 23, side) * Math.min(1, k * 6) * Math.min(1, (1 - k) * 5 + .3) + 9 * smooth(.62, 1, k) ** 2 + talus(s, f - a, side) * smooth(CITY + 280, CITY + 600, s); ao = skyAtY(bed, bed, 260) * (.75 + .25 * (1 - k)); }
    else if (j <= nf + nw) { const t = tau((j - nf) / nw), k = bands(t); a = mix(f, r, t - fault(s, t, side)) + bite(s, t, side); y = Math.max(mix(bed, RIM, k) + 9 * (1 - smooth(0, .08, t)), bed + talus(s, 0, side) + 9); if (s < CITY + 280) a = mix(y < YWALL ? A0 + 26 + (y - Y0) / TH * TW : WALL + 22, a, smooth(CITY + 4, CITY + 280, s)); /* 从城区的台阶坡面慢慢过渡到天然剖面 */ ao = .62 + .38 * k; } else { const k = (j - nf - nw) / nt; a = r + strip * k; y = RIM + .5 - (k >= 1 ? drop : 0) + 1.2 * n3(s / 40, a / 40, 5); ao = 1; }
    const q = fromAxis(s, a * side); if (j >= nf * .8 && j <= nf + nw) { const e = Math.min(1, (j - nf * .8) / (nf * .2)) * Math.min(1, (nf + nw - j) / 2 + .2), c = crag(q[0], y, q[1], d) * e; a -= c; ao *= clamp(.62 + c * .07, .5, 1); const p = fromAxis(s, a * side); P.x = p[0]; P.z = p[1]; } else { P.x = q[0]; P.z = q[1]; } P.y = y; P.ao = ao;
  }, side > 0);
  if (o.lod < 2) return; for (const f of FALLS[side]) { if (f.s + f.w < s0 || f.s - f.w > s1) continue; const r = rng(f.seed), n = Math.round((o.lod > 2 ? 46 : 16) * Math.min(1.6, f.w / 80)); for (let i = 0; i < n; i++) { const s = f.s + (r() - .5) * 2.1 * f.w, d = r() * r() * f.w * 1.35 - 2, q = r(), R = .7 + q ** 4 * (3 + f.h * .11); if (s < s0 || s >= s1) continue; const a = footA(s, side) - d, y = bedY(s) + talus(s, Math.max(0, d), side); if (a > Math.max(abyss(s, side) + 4, 20)) boulder(o, s, a * side, y, R, r); } }
}
/** 一块滚石：揉皱的球，下面埋一截 */
function boulder(o: Out, s: number, d: number, y: number, R: number, r: () => number) { const q = fromAxis(s, d), a = .75 + r() * .5, b = .6 + r() * .45, c = .75 + r() * .5, k = r() * 50, n = o.lod > 2 ? 9 : 6; sheet(o, n, Math.ceil(n * .6), (u, v) => { const e = u * 6.28318, w = clamp(v, .02, .98) * Math.PI - Math.PI / 2, x = Math.cos(w) * Math.cos(e), z = Math.cos(w) * Math.sin(e), h = Math.sin(w), m = R * (1 + .34 * n3(x * 1.3 + k, h * 1.3, z * 1.3)); P.x = q[0] + x * a * m; P.y = y + (h * b + .28) * m; P.z = q[1] + z * c * m; P.ao = .55 + .45 * clamp(h + .6); }, true); }
/** 主峡谷东壁：巨门两侧的崖面。side 是 z 的正负，z0、z1 是离门的距离 */
export function front(o: Out, side: number, z0: number, z1: number) {
  const d = STEP[o.lod], nu = Math.max(2, Math.round((z1 - z0) / d)), nw = Math.round(760 / d), nt = 3, nv = nw + nt, strip = STRIP[o.lod], drop = STEP[o.lod] * .5 + 5;
  sheet(o, nu, nv, (u, v) => {
    const z = (z0 + (z1 - z0) * u) * side, j = v * nv, w = frontW(z), f = frontX(z); let x: number, y: number, ao: number; if (j <= nw) { const t = tau(j / nw), k = bands(t); x = f - (1 - t + fault(z, t, 5)) * w; y = mix(YARD - 4, RIM, k); ao = .7 + .3 * k; const e = Math.min(1, (nw - j) / 2 + .2), c = crag(x, y, z, d) * e; x -= c; ao *= clamp(.62 + c * .07, .5, 1); } else { const k = (j - nw) / nt; x = f + strip * k; y = RIM + .5 - (k >= 1 ? drop : 0) + 1.2 * n3(z / 40, x / 40, 5); ao = 1; } P.x = x; P.y = Math.min(y, jawY(Math.abs(z)) - (Math.abs(z) < 640 ? 2 : 0)); P.z = z; P.ao = ao;
  }, side < 0);
}
/** 门洞两侧岩柱朝里的一面，坝体就卡在这里 */
export function jaw(o: Out, side: number) {
  const d = STEP[o.lod], x1 = 104, nu = Math.max(3, Math.round(200 / d)), nw = Math.max(4, Math.round(640 / d)), nv = nw; sheet(o, nu, nv, (u, v) => {
    const k = clamp(v) * 640, a0 = GATE.long - 6, a = k < 424 ? a0 + 40 * k / 424 : a0 + 40 + (k - 424), y = v < 0 ? YARD + v * 10 : k < 424 ? YARD + k * 422 / 424 : jawY(a), z = a * side, f = frontX(z), w = frontW(z), t = unbands((y - YARD) / (RIM - YARD)), x = mix(f - (1 - t + fault(z, t, 5)) * w - 2, x1, u), c = crag(x, y, z, d) * Math.min(1, v * 12 + .15); P.x = x; P.y = y + (k > 424 ? c * .3 : 0); P.z = (a - c) * side; P.ao = (.6 + .4 * clamp((y - YARD) / 480)) * clamp(.62 + c * .07, .5, 1);
  }, side > 0);
}
/** 深渊内壁。y 从谷底到 DEEP，越深格子越疏，反正看不见 */
export function shaft(o: Out, side: number, s0: number, s1: number) {
  const d = [60, 18, 7, 3.6][o.lod], head = s0 < AB0 + 170, nu = Math.max(3, Math.round((s1 - s0) / d) + (head ? 6 : 0)), nv = Math.max(6, Math.round(420 / d) + (o.lod ? 8 : 4)), city = s1 <= CITY + 1;
  sheet(o, nu, nv, (u, v) => {
    let s = s0 + (s1 - s0) * u; if (head) { const th = clamp(u * 2) * Math.PI / 2; s = u < .5 ? AB0 + .5 + 169.5 * (1 - Math.cos(th)) : mix(AB0 + 170, s1, u * 2 - 1); if (u < 0) s = AB0 + .5; } s = clamp(s, AB0 + .5, AB1 - 1);
    const bed = bedY(s), h = v <= 0 ? 0 : (bed - DEEP) * (.28 * v + .72 * v * v * v), y = bed - h - (v < 0 ? v * 10 : 0), w = abyss(s, side), q = fromAxis(s, w * side), c = Math.min(crag(q[0], y, q[1], d), w * .4) * smooth(city ? 8 : 0, city ? 22 : 6, h) + 3.5 * smooth(60, 500, h) * n3(s / 130, y / 210, side * 3), a = Math.max(.2, w - c), p = fromAxis(s, a * side); P.x = p[0]; P.y = y; P.z = p[1]; P.ao = skyAtY(y, bed, Math.max(30, 2 * w)) * clamp(.62 + c * .07, .5, 1);
  }, side < 0);
}
/** 剖面盒侧面的岩层：x 处一道竖直的断面，z 从 z0 到 z1，从 y0 到地面；face 是露出来的一面朝 x 的哪边 */
export function section(o: Out, x: number, z0: number, z1: number, y0: number, top: (z: number) => number, face: number) { sheet(o, Math.round(Math.abs(z1 - z0) / 4), 60, (u, v) => { const z = mix(z0, z1, clamp(u)), t = top(z), y = mix(y0, t, clamp(v)); P.x = x - face * (2.2 + 1.6 * n3(z / 34, y / 13, x / 100) + .7 * n3(z / 7, y / 4, 3)) * (v >= 1 ? .1 : 1); P.y = y; P.z = z; P.ao = .8; }, face > 0); }
/** 深渊的底：一片黑，盖住掉到底的地形 */
export function bottom(o: Out, s0: number, s1: number) { const d = [120, 60, 30, 20][o.lod]; sheet(o, Math.max(2, Math.round((s1 - s0) / d)), 6, (u, v) => { const s = mix(s0, s1, u), q = fromAxis(s, (v - .5) * 2.6 * ABYSS * 1.5); P.x = q[0]; P.y = DEEP + 260 + 30 * n3(s / 90, v * 3, 2); P.z = q[1]; P.ao = 0; }, true); }
/** 滑坡：一片阶地连同房子滑下去，露出岩面和碎石 */
export function slide(o: Out, side: number, x0: number, x1: number, a0: number, a1: number, h: (x: number, a: number) => number) {
  const d = STEP[o.lod] * .8, nu = Math.max(4, Math.round((x1 - x0) / d)), nv = Math.max(4, Math.round((a1 - a0) * 1.3 / d)); sheet(o, nu, nv, (u, v) => { const x = mix(x0, x1, u), a = mix(a0, a1, v), z = a * side, y = h(x, a), r = 3.4 * n3(x / 21, y / 21, z / 21) + (d < 12 ? 1.8 * Math.abs(n3(x / 7, y / 7, z / 7)) + 1.1 * n3(x / 3.1, y / 3.1, z / 3.1) : 0); P.x = x; P.y = y + r; P.z = z; P.ao = .8 + .04 * r; }, side > 0);
}
void ABYSS; export type { Rock };
