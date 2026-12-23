// 岩壁网格：地形是水平投影的格子，近处的陡崖只能靠自己的网格。位置都取自 plan.ts，和地形同一条剖面，只在此基础上往外添岩层的凸凹。
// 往外添的量恒为正，地形又统一往里退一点，所以地形不会从岩面里戳出来。
import { G, clamp, gnoise3, mix, rng, smooth } from '../../shared/noise.ts';
import { skyAtY, type Out, type Rock } from './kit.ts';
import { A0, ABYSS, GATE, TH, TW, WALL, Y0, YWALL, AB0, AB1, CITY, DEEP, LAY, LOW, RIM, YARD, FALLS, abyss, backAt, bedY, endFront, endWall, footA, front1, fromAxis, frontW, frontX, jawY, side1, talus } from './plan.ts';

/** 岩面网格的坐标原点按 1024 米对齐，着色器里的噪声每 1024 米一循环，块与块之间才接得上 */
export const snap = (v: number) => Math.round(v / 1024) * 1024;
/** 塬边往里多铺的宽度：地形在崖顶往里让出的米数随远近变，这一条要盖得住 */
const STRIP = [640, 210, 80, 44];
const STEP = [60, 18, 6.5, 3], P = { x: 0, y: 0, z: 0, ao: 1 }; type Fn = (u: number, v: number) => void;
const n3 = (x: number, y: number, z: number) => { gnoise3(x, y, z); return G.v; };
const h1 = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
/** 竖向节理把岩壁切成一根根宽窄不一的岩块：块与块前后错开，缝往里凹。u 是沿崖壁的米数，w 是平均块宽 */
function joint(u: number, w: number, lay: number, out: number, crack: number): number { const v = u / w + .9 * n3(u / w / 2.7, lay * 3.7, 11), i = Math.floor(v), f = v - i, a = h1(i, lay), e = Math.min(f, 1 - f) * w; return out * a * a + (e < crack ? -crack * .9 * (1 - e / crack) * (.3 + h1(i + (f > .5 ? 1 : 0), lay + 5)) : 0); }
/** 岩层凹凸（米，不为负）：一层层厚薄不等的出檐、竖向节理和碎块；顶上的黄土没有层，只有雨水冲出的竖沟。q 是格距，比格距细的不算；u 是沿崖壁的米数 */
export function crag(x: number, y: number, z: number, q: number, u = (x + z) * .7): number {
  const w = n3(x / 210, y / 160, z / 210) * 9, h = (y + w) / 8.6, i = Math.floor(h), f = h - i, a = n3(i * 7.3, x / 190, z / 190), b = n3(i * 7.3 + 7.3, x / 190, z / 190), soil = smooth(RIM - 104, RIM - 88, y + w * .4) * (y > 300 ? 1 : 0); let d = 2.8 + 2.6 * mix(a, b, smooth(.72, .98, f)) + (1 - f) * .5; // 每层八九米厚，层与层之间突然进出
  const g = Math.floor((y + w * 1.6) / 37); if (q < 45) d += joint(u, 88, g, 9, 4); if (q < 12) d += joint(u, 23, g * 3 + Math.floor(h / 3), 5.5, 2.6) + 1.2 * n3(x / 17, y / 21, z / 17) + 1.1 * Math.abs(n3(x / 9, y / 40, z / 9)); if (q < 4) d += joint(u, 6.5, i, 1.7, .9) + .55 * n3(x / 5.2, y / 4.1, z / 5.2) + .3 * n3(x / 2.1, y / 1.8, z / 2.1);
  if (soil > 0) { let e = 3 + 2 * n3(u / 70, y / 300, 5); if (q < 12) e += 5.5 * (1 - 2.2 * Math.abs(n3(u / 15, y / 260, 7))) + 1.6 * n3(u / 40, y / 30, 3); if (q < 4) e += 1.3 * (1 - 2.4 * Math.abs(n3(u / 4.3, y / 120, 9))) + .3 * n3(x / 2.1, y / 1.8, z / 2.1); d = mix(d, e, soil); } return Math.max(0, d + 1.2);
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
/** 崖面由下往上分几排：每个岩层界面都正好落在一排上，陡坎的棱角不会被抹掉。返回每排的高度（占崖高的几成） */
const ROWS = STEP.map(d => { const L = [.06, .015, .095, .01, .16, .025, .085, .01, .14, .025, .095, .08, .20], o = [0]; for (let i = 1; i < LAY.length; i++) { const n = Math.max(1, Math.round(Math.hypot(L[i - 1] * 560, (LAY[i] - LAY[i - 1]) * 560) / d)); for (let k = 1; k <= n; k++) o.push(LAY[i - 1] + (LAY[i] - LAY[i - 1]) * k / n); } return o; });

/** 天然段崖面在海拔 y 处离谷轴多远（不含岩层的细碎出檐），栈道贴着它走 */
export function faceA(s: number, side: number, y: number, plain = false): number { const b = bedY(s); return footA(s, side) + backAt(side1(s, side, plain), (y - b) / (RIM - b)); }
/** 天然段一侧：从深渊边的石台、岩壁，到塬边 */
export function wall(o: Out, side: number, s0: number, s1: number) {
  const d = STEP[o.lod], nu = Math.max(2, Math.round((s1 - s0) / d)), rows = ROWS[o.lod], nf = Math.max(2, Math.round(170 / d / 1.6)), nw = rows.length - 1, nt = 3, nv = nf + nw + nt, strip = STRIP[o.lod], drop = STEP[o.lod] * .5 + 5;
  sheet(o, nu, nv, (u, v) => {
    const s = s0 + (s1 - s0) * u, j = v * nv, f = footA(s, side), pr = side1(s, side), r = f + pr[pr.length - 1], bed = bedY(s); let a: number, y: number, ao: number;
    if (j < nf) { const w = abyss(s, side), e = Math.max(w - 1, 4), k = Math.max(0, j / nf); a = mix(e, f, k); y = bed + 1.6 * n3(s / 23, a / 23, side) * Math.min(1, k * 6) * Math.min(1, (1 - k) * 5 + .3) + talus(s, f - a, side) * smooth(0, .16, k) * smooth(CITY + 280, CITY + 600, s); ao = skyAtY(bed, bed, 260) * (.75 + .25 * (1 - k)); }
    else if (j <= nf + nw) { const k = rows[Math.max(0, Math.min(nw, Math.round(j - nf)))]; a = f + backAt(pr, k); y = Math.max(mix(bed, RIM, k), bed + talus(s, 0, side) * (1 - smooth(0, .2, k))); if (s < CITY + 280) a = mix(y < YWALL ? A0 + 26 + (y - Y0) / TH * TW : WALL + 22, a, smooth(CITY + 4, CITY + 280, s)); /* 从城区的台阶坡面慢慢过渡到天然剖面 */ ao = .62 + .38 * k; } else { const k = (j - nf - nw) / nt; a = r + strip * k; y = RIM + .5 - (k >= 1 ? drop : 0) + 1.2 * n3(s / 40, a / 40, 5); ao = 1; }
    const q = fromAxis(s, a * side); if (j >= nf * .8 && j <= nf + nw) { const e = Math.min(1, (j - nf * .8) / (nf * .2)) * Math.min(1, (nf + nw - j) / 2 + .2), c = crag(q[0], y, q[1], d, s) * e; a -= c; ao *= clamp(.5 + c * .055, .42, 1); const p = fromAxis(s, a * side); P.x = p[0]; P.z = p[1]; } else { P.x = q[0]; P.z = q[1]; } if (s > 11700) { const end = endWall(s, y), w = fromAxis(s, (a + 60 * end) * side); P.x = w[0]; P.z = w[1]; y -= 16 * end; } P.y = y; P.ao = ao;
  }, side > 0);
  rubble(o, side, s0, s1, (s, d) => { const a = footA(s, side) - d; return a > Math.max(abyss(s, side) + 4, 20) ? [...fromAxis(s, a * side).slice(0, 2), bedY(s) + talus(s, Math.max(0, d), side)] : undefined; });
}
/** 碎石锥上的滚石：大多是小块，偶尔有房子那么大的 */
function rubble(o: Out, id: number, s0: number, s1: number, at: (s: number, d: number) => number[] | undefined) {
  if (o.lod < 2) return; for (const f of FALLS[id]) { if (f.s + f.w < s0 || f.s - f.w > s1) continue; const r = rng(f.seed), n = Math.round((o.lod > 2 ? 170 : 34) * Math.min(1.8, f.w / 70)); for (let i = 0; i < n; i++) { const s = f.s + (r() - .5) * 2.1 * f.w, d = r() * f.w * (.25 + r() * 1.05) - 2, q = r(), R = .35 + q ** 6 * (2.4 + f.h * .1), k = r() * 1e6; if (s < s0 || s >= s1 || (o.lod < 3 && R < .8)) continue; const c = at(s, d); if (c) boulder(o, c[0], c[1], c[2], R, rng(k)); } }
}
const ICO = (() => { const t = 1.618034, v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]], f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]], a = f.map(q => q.map(i => v[i])), b: number[][][] = [], mid = (p: number[], q: number[]) => p.map((c, i) => (c + q[i]) / 2); for (const [p, q, r] of a) { const x = mid(p, q), y = mid(q, r), z = mid(r, p); b.push([p, x, z], [x, q, y], [z, y, r], [x, y, z]); } return [a, b].map(s => s.map(q => q.map(p => { const l = Math.hypot(p[0], p[1], p[2]); return p.map(c => c / l); }))); })();
/** 一块滚石：十几个随机平面切出来的多面体，棱角分明，下面埋一截 */
function boulder(o: Out, x: number, z: number, y: number, R: number, r: () => number) {
  const pl: number[][] = []; for (let i = 0; i < 13; i++) { const e = r() * 6.283, w = r() * 2 - 1, c = Math.sqrt(1 - w * w); pl.push([Math.cos(e) * c, w, Math.sin(e) * c, .55 + r() * .4]); } const sx = .8 + r() * .7, sy = .55 + r() * .4, sz = .7 + r() * .5, T = ICO[o.lod > 2 && R > .7 ? 1 : 0], n = T.length * 3, pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), idx = new Uint16Array(n), cx = o.m.cx, cz = o.m.cz, ox = snap(cx), oz = snap(cz), drop = ((x - cx) ** 2 + (z - cz) ** 2) / 12742000; let k = 0;
  for (const f of T) { const q = f.map(d => { let m = 1.2; for (const p of pl) { const c = d[0] * p[0] + d[1] * p[1] + d[2] * p[2]; if (c > .05) m = Math.min(m, p[3] / c); } return [x + d[0] * m * R * sx, y + (d[1] * m * sy + .22) * R, z + d[2] * m * R * sz]; }), [a, b, c] = q, u = b.map((v, i) => v - a[i]), v = c.map((w, i) => w - a[i]); let N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const L = Math.hypot(...N) || 1, s = N[0] * f[0][0] + N[1] * f[0][1] + N[2] * f[0][2] < 0 ? -1 : 1; N = N.map(w => w / L * s);
    for (const w of s < 0 ? [a, c, b] : q) { pos[k * 3] = w[0] - ox; pos[k * 3 + 1] = w[1] - drop; pos[k * 3 + 2] = w[2] - oz; nor[k * 4] = N[0] * 127; nor[k * 4 + 1] = N[1] * 127; nor[k * 4 + 2] = N[2] * 127; nor[k * 4 + 3] = 127 * clamp(.62 + (w[1] - y) / R * .5, .45, 1); idx[k] = k; k++; } } o.rock.push({ pos, nor, idx: idx as unknown as Uint32Array });
}
/** 主峡谷东壁：巨门两侧的崖面。side 是 z 的正负，z0、z1 是离门的距离 */
export function front(o: Out, side: number, z0: number, z1: number) {
  const d = STEP[o.lod], rows = ROWS[o.lod], nu = Math.max(2, Math.round((z1 - z0) / d)), nw = rows.length - 1, nt = 3, nv = nw + nt, strip = STRIP[o.lod], drop = STEP[o.lod] * .5 + 5, id = side * 3;
  sheet(o, nu, nv, (u, v) => {
    const Z = z0 + (z1 - z0) * u, z = Z * side, j = Math.round(v * nv), f = frontX(z), pr = front1(z), foot = f - frontW(z), rim = foot + pr[pr.length - 1]; let x: number, y: number, ao: number;
    if (j <= nw) { const k = rows[Math.max(0, j)]; /* 网格一直插到谷底以下，碎石坡由地形盖上来 */ x = foot + backAt(pr, k); y = mix(YARD - 6, RIM, k); ao = .7 + .3 * k; const e = Math.min(1, (nw - j) / 2 + .2) * (j < 1 ? .4 : 1), c = crag(x, y, z, d, Z) * e; x -= c; ao *= clamp(.5 + c * .055, .42, 1); } else { const k = (j - nw) / nt; x = rim + strip * k; y = RIM + .5 - (k >= 1 ? drop : 0) + 1.2 * n3(z / 40, x / 40, 5); ao = 1; } const end = Z > 1300 ? endFront(z, y) : 0; P.x = x + 60 * end; P.y = Math.min(y, jawY(Math.abs(z)) - (Math.abs(z) < 640 ? 2 : 0)) - 14 * end; P.z = z; P.ao = ao;
  }, side < 0);
  rubble(o, id, z0, z1, (s, q) => [frontX(s * side) - frontW(s * side) - q, s * side, YARD + .15 + talus(s, Math.max(0, q), id)]);
}
/** 门洞两侧岩柱朝里的一面，坝体就卡在这里 */
export function jaw(o: Out, side: number) {
  const d = STEP[o.lod], x1 = 104, nu = Math.max(3, Math.round(200 / d)), nw = Math.max(4, Math.round(640 / d)), nv = nw; sheet(o, nu, nv, (u, v) => {
    const k = clamp(v) * 640, a0 = GATE.long - 6, a = k < 424 ? a0 + 40 * k / 424 : a0 + 40 + (k - 424), y = v < 0 ? YARD + v * 10 : k < 424 ? YARD + k * 422 / 424 : jawY(a), z = a * side, f = frontX(z), w = frontW(z), x = mix(f - w + backAt(front1(z), (y - YARD) / (RIM - YARD)) - 2, x1, u), c = crag(x, y, z, d, x) * Math.min(1, v * 12 + .15); P.x = x; P.y = y + (k > 424 ? c * .3 : 0); P.z = (a - c) * side; P.ao = (.6 + .4 * clamp((y - YARD) / 480)) * clamp(.62 + c * .07, .5, 1);
  }, side > 0);
}
/** 深渊内壁在 y 处往里凸多少米。镶着楼的一段岩面凿平过，凸起很小；没有楼的地方照旧参差 */
export function jut(s: number, y: number, side: number, d: number, w = abyss(s, side), bed = bedY(s), q: ArrayLike<number> = fromAxis(s, w * side), city = s <= CITY): number {
  const h = bed - y, c = Math.min(crag(q[0], y, q[1], d, s), w * .4) * smooth(city ? 8 : 0, city ? 22 : 6, h) + 3.5 * smooth(60, 500, h) * n3(s / 130, y / 210, side * 3), k = smooth(LOW[0] - 160, LOW[0], s) * (1 - smooth(LOW[1], LOW[1] + 160, s)) * (1 - smooth(270, 430, h)); return k ? mix(c, clamp(c * .14, -.6, 1.4), k) : c;
}
/** 深渊内壁。y 从谷底到 DEEP，越深格子越疏，反正看不见 */
export function shaft(o: Out, side: number, s0: number, s1: number) {
  const d = [60, 18, 7, 3.6][o.lod], head = s0 < AB0 + 170, nu = Math.max(3, Math.round((s1 - s0) / d) + (head ? 6 : 0)), nv = Math.max(6, Math.round(420 / d) + (o.lod ? 8 : 4)), city = s1 <= CITY + 1;
  sheet(o, nu, nv, (u, v) => {
    let s = s0 + (s1 - s0) * u; if (head) { const th = clamp(u * 2) * Math.PI / 2; s = u < .5 ? AB0 + .5 + 169.5 * (1 - Math.cos(th)) : mix(AB0 + 170, s1, u * 2 - 1); if (u < 0) s = AB0 + .5; } s = clamp(s, AB0 + .5, AB1 - 1);
    const bed = bedY(s), h = v <= 0 ? 0 : (bed - DEEP) * (.28 * v + .72 * v * v * v), y = bed - h - (v < 0 ? v * 10 : 0), w = abyss(s, side), q = fromAxis(s, w * side), c = jut(s, y, side, d, w, bed, q, city), a = head && u <= 0 ? 0 : Math.max(.2, w - c) /* 西头两壁合拢，不留缝 */, p = fromAxis(s, a * side); P.x = p[0]; P.y = y; P.z = p[1]; P.ao = skyAtY(y, bed, Math.max(30, 2 * w)) * clamp(.62 + c * .07, .5, 1);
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
