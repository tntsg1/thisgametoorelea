// 缩放时楼会不会突然出现或消失：同一平方公里在第 0–6 级各生成一遍，按 32 米一格记下最高点，逐级比较。
//   npx esbuild tools/lods.ts --bundle --platform=node --format=esm --loader:.glsl=text --outfile=assets_src/lods.mjs
//   node assets_src/lods.mjs [--at=x,z 默认查九处] [--ch=630] [--min=12 只比高过这么多米的，看村房用 3]
// “粗的缺 a/b”：细的那级有 b 格高过 12 米，其中 a 格在粗的那级（连同相邻八格）不到六成高。2↔3 级会缺几个百分点，是十几米高的行道树，不是楼。
import { CUBE, expand } from '../src/scenes/city/boxes.ts';
import { SIZE, chunk } from '../src/scenes/city/chunk.ts';
import { groundY } from '../src/scenes/city/terrain.ts';

const arg = (n: string) => process.argv.find(a => a.startsWith(`--${n}=`))?.slice(n.length + 3), G = 32, SIDE = 1024, N = SIDE / G, ch = +(arg('ch') ?? 630), at = arg('at')?.split(',').map(Number), MIN = +(arg('min') ?? 12);
const spots: [string, number, number][] = at ? [['这里', at[0], at[1]]] : [['东郊卫星城', 19500, 8500], ['西南卫星城', -21000, 17800], ['南卫星城', 1000, 38000], ['北郊', 3000, -4000], ['四环外', -5000, 8000], ['曙光城', 1000, -10200], ['巨石城外城', -8600, 9300], ['远溪镇', -3650, -27020], ['贝特街', -100, 3000]];
for (const [name, X, Z] of spots) {
  const x0 = Math.floor(X / SIDE) * SIDE, z0 = Math.floor(Z / SIDE) * SIDE, base = Float32Array.from({ length: N * N }, (_, i) => groundY(x0 + (i % N + .5) * G, z0 + (Math.floor(i / N) + .5) * G));
  const H = SIZE.map((s, lv) => {
    const h = new Float32Array(N * N), put = (x: number, y: number, z: number) => { const a = Math.floor((x - x0) / G), b = Math.floor((z - z0) / G), k = b * N + a; if (a >= 0 && b >= 0 && a < N && b < N) h[k] = Math.max(h[k], y - base[k]); };
    const tri = (A: number[], B: number[], C: number[]) => { const L = Math.max(Math.hypot(B[0] - A[0], B[2] - A[2]), Math.hypot(C[0] - A[0], C[2] - A[2]), Math.hypot(B[0] - C[0], B[2] - C[2])), n = Math.min(40, Math.max(1, Math.ceil(L / 12))); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v; put(A[0] * w + B[0] * u + C[0] * v, A[1] * w + B[1] * u + C[1] * v, A[2] * w + B[2] * u + C[2] * v); } };
    for (let i = Math.floor(x0 / s); i * s < x0 + SIDE; i++) for (let j = Math.floor(z0 / s); j * s < z0 + SIDE; j++) {
      const r = chunk({ lv, i, j, ch }), cx = (i + .5) * s, cz = (j + .5) * s;
      if (r.geo) { const { pos: p, idx, sx, sy } = r.geo, kx = sx / 32767, ky = sy / 32767, V = (q: number) => [p[q * 4] * kx + cx, p[q * 4 + 1] * ky + r.y, p[q * 4 + 2] * kx + cz]; for (let k = 0; k < idx.length; k += 3) tri(V(idx[k]), V(idx[k + 1]), V(idx[k + 2])); }
      if (r.box) { const m = expand(r.box).mat; for (let k = 0; k < m.length; k += 16) { const V = (q: number) => { const [a, b, d] = [0, 1, 2].map(o => CUBE.pos[q * 3 + o]), e = (o: number) => m[k + o] * a + m[k + 4 + o] * b + m[k + 8 + o] * d + m[k + 12 + o]; return [e(0) + cx, e(1) + r.y, e(2) + cz]; }; for (let c = 0; c < CUBE.idx.length; c += 3) tri(V(CUBE.idx[c]), V(CUBE.idx[c + 1]), V(CUBE.idx[c + 2])); } }
    }
    return h;
  });
  const near = (h: Float32Array, k: number) => { let m = 0; const a = k % N, b = Math.floor(k / N); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (a + i >= 0 && b + j >= 0 && a + i < N && b + j < N) m = Math.max(m, h[(b + j) * N + a + i]); return m; };
  const lost = (a: Float32Array, b: Float32Array) => { let n = 0, t = 0; for (let k = 0; k < N * N; k++) if (a[k] > MIN) { t++; if (near(b, k) < a[k] * .6) n++; } return `${n}/${t}`; };
  console.log(name, H.slice(1).map((f, i) => `${i}↔${i + 1}级 粗的缺 ${lost(f, H[i])} 细的缺 ${lost(H[i], f)}`).join('；'));
}
