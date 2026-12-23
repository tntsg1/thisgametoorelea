// 货币。银币（第二代）按第 210、211 章：10 克，九成银一成铜；正面艺术体“N”，像数字 1；背面裂爪蟹的钳子沿边缘围成“F”，纹路像分叉的橄榄枝；边缘粗齿、细齿各 202 条。
import * as THREE from 'three';
import type { Exhibit } from '../types.ts';

const N = 768;
/** 用画布画浮雕高度，再转成网格的位移 */
const relief = (draw: (g: CanvasRenderingContext2D, R: number) => void, blur: number) => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true })!; g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.translate(N / 2, N / 2); g.filter = `blur(${blur}px)`; g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; draw(g, N / 2); const d = g.getImageData(0, 0, N, N).data; return (x: number, y: number) => { const u = Math.min(N - 1.001, Math.max(0, (x + 1) / 2 * (N - 1))), v = Math.min(N - 1.001, Math.max(0, (1 - y) / 2 * (N - 1))), i = u | 0, j = v | 0, a = u - i, b = v - j, q = (p: number, r: number) => d[(r * N + p) * 4] / 255; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }; };
const front = relief((g, R) => {
  // 左竖短、右竖长，斜笔从左上落到右下：远看是 N，近看又像 1
  const s = R * .5; g.beginPath(); g.moveTo(-s * .74, s * .92); g.lineTo(-s * .74, -s * .30); g.lineTo(-s * .40, -s * .62); g.lineTo(s * .36, s * .34); g.lineTo(s * .36, -s * .98); g.lineTo(s * .76, -s * 1.12); g.lineTo(s * .76, s * .92); g.lineTo(s * .44, s * .92); g.lineTo(-s * .40, -s * .10); g.lineTo(-s * .40, s * .92); g.closePath(); g.fill();
  g.lineWidth = R * .012; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.moveTo(Math.sin(a) * R * .76, Math.cos(a) * R * .76); g.lineTo(Math.sin(a) * R * .83, Math.cos(a) * R * .83); g.stroke(); }
}, 1.6);
const back = relief((g, R) => {
  const arc = (r: number, a0: number, a1: number, w0: number, w1: number) => { for (let i = 0; i <= 90; i++) { const t = i / 90, a = a0 + (a1 - a0) * t; g.beginPath(); g.arc(Math.cos(a) * R * r, Math.sin(a) * R * r, R * (w0 + (w1 - w0) * t), 0, 7); g.fill(); } };
  // 钳臂沿左缘向上，两根钳指向右展开，成为 F 的两横
  arc(.62, 2.35, 4.35, .060, .115); g.beginPath(); g.moveTo(-R * .30, -R * .66); g.bezierCurveTo(R * .02, -R * .86, R * .42, -R * .74, R * .60, -R * .40); g.bezierCurveTo(R * .36, -R * .54, R * .06, -R * .52, -R * .26, -R * .40); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(-R * .58, -R * .20); g.bezierCurveTo(-R * .20, -R * .34, R * .20, -R * .22, R * .36, R * .06); g.bezierCurveTo(R * .12, -R * .06, -R * .20, -R * .04, -R * .54, R * .06); g.closePath(); g.fill();
  // 鳞片状的叶子，沿臂和指排列
  const leaf = (x: number, y: number, a: number, l: number) => { g.save(); g.translate(x * R, y * R); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * R * .5, -l * R * .34, l * R, 0); g.quadraticCurveTo(l * R * .5, l * R * .34, 0, 0); g.fill(); g.restore(); };
  for (let i = 0; i < 9; i++) { const a = 2.42 + i * .215; leaf(Math.cos(a) * .55, Math.sin(a) * .55, a + 2.35, .17 - i * .004); leaf(Math.cos(a) * .70, Math.sin(a) * .70, a + .75, .13); }
  for (let i = 0; i < 5; i++) { leaf(-.12 + i * .13, -.42 + i * i * .006, .9 - i * .05, .12); leaf(-.30 + i * .13, .02 + i * i * .005, 1.0 - i * .05, .11); }
}, 1.3);

export const silver = (): Exhibit => ({
  float: true, view: [-24, 14, 1.02],
  build(k) {
    // 10 克、九银一铜，密度约 10.3；取直径 30 毫米，厚约 1.4 毫米（尺寸为推测）
    const R = .015, T = .0014, G = new THREE.Group(), m = k.mat('silver', { rough: .27, wear: .22, grain: .00025, bump: .05 }), e = R * .94;
    const face = (f: (x: number, y: number) => number, back: boolean) => { const g = new THREE.RingGeometry(R * .0001, e, 420, 210), p = g.getAttribute('position') as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / R, y = p.getY(i) / R, r = Math.hypot(x, y), rim = Math.min(1, Math.max(0, (r - .875) / .018)), field = -.10 * (1 - rim) + rim * .06; p.setZ(i, T / 2 + (field + f(back ? x : x, y) * .20 * (1 - rim)) * T); } g.computeVertexNormals(); const o = new THREE.Mesh(g, m); if (back) o.rotation.y = Math.PI; return o; };
    G.add(face(front, false), face(back, true));
    // 边缘：202 条粗齿，之间各夹一条细齿
    const n = 202 * 16, h = 10, pos: number[] = [], idx: number[] = [];
    for (let j = 0; j <= h; j++) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, u = i / 16 % 1, big = Math.max(0, 1 - Math.abs(u - .3) / .22), fine = Math.max(0, 1 - Math.abs(u - .8) / .09) * .6, t = j / h, c = Math.min(1, Math.min(t, 1 - t) * 6), edge = Math.sqrt(1 - (1 - c) ** 2), r = e + (R - e) * edge - (1 - Math.min(1, big + fine)) * R * .011 * (c > .9 ? 1 : 0); pos.push(Math.cos(a) * r, Math.sin(a) * r, (t - .5) * T * 1.12); if (j < h) { const p = j * n + i, q = j * n + (i + 1) % n; idx.push(p, q, q + n, p, q + n, p + n); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); G.add(new THREE.Mesh(g, m)); return G;
  },
  rows: [['重量', '10 克', 210], ['成分', '银 90%，铜 10%', 210], ['直径', '30 毫米', undefined, true]],
  parts: [{ name: '艺术体“N”，也像数字 1', at: [.0056, .0050, .0009], dir: [0, 0, 1], ch: 211 }, { name: '粗齿边、细齿边各 202 条', at: [.0106, -.0106, 0], dir: [.7, -.7, .8], ch: 211 }, { name: '背面：裂爪蟹钳子围成“F”', at: [.0072, .0066, -.0009], dir: [0, 0, -1], ch: 211 }],
});
