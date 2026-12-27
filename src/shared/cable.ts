// 掉下来的主缆落在哪里。后台线程、主线程、着色器用同一套公式。
// 依据：资料-太空电梯.md。九万公里的缆从顶端断开，按重力、自转和张力逐秒推算：缆上 1000 公里处落在基座以东 34 公里，3000 → 330，8000 → 1420，12000 → 2230 公里。
// 所以每公里地面上叠着四五公里长的缆，越靠近基座叠得越多；缆几乎是竖直放下来的，横着走得慢，像把绳子放到地上，落成一圈压着一圈、往东推移的绳圈。
// 再往上的一大半以每秒八公里以上贴着大气进来，烧掉打碎，只剩零散的残段。圈有多大、哪里断开是推测。
import { R } from './geo.ts';
import { clamp, smooth } from './noise.ts';
const KM = 1000;
/** 电梯基座 */ export const BASE = { lon: 25.25, lat: .55 } as const;
/** 基座在立方体面内的坐标（米） */ export const BX = BASE.lon * Math.PI / 180 * R, BY = Math.atan(Math.tan(BASE.lat * Math.PI / 180) / Math.cos(BASE.lon * Math.PI / 180)) * R;
/** 整数格子的随机数，和着色器里的 wh 一位不差 */
export function wh(i: number, j: number, k: number): number { let h = Math.imul(i, 0x1b873593) ^ Math.imul(j, 0x2f0b4c47) ^ Math.imul(k, 0x5bd1e995); h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15; return (h >>> 8) / 16777216; }

// ───────── 绳圈 ─────────
/** 一圈的名义长度；一共几圈；第一圈的中心在基座以东多远；第 u 圈的中心再往东 K·u^1.5 米；断口按八分之一圈一格 */
export const TURN = 82 * KM, TURNS = 136, FIRST = 12 * KM, PUSH = 1260, CELL = TURN / 8;
/** 圈有多大：头几圈小，后来稳定在半径十三公里上下 */ const big = (n: number) => 13 * KM - 6 * KM * Math.exp(-n / 4);
/** 每半圈一个结点：东西半径、南北半径、往北偏多少、往东偏多少 */
const knots: number[][] = [];
function knot(m: number): number[] { let k = knots[m]; if (!k) { const r = big(m / 2), g = Math.min(1, m / 10); k = knots[m] = [r * (.66 + .62 * wh(m, 1, 81)), r * (.64 + .62 * wh(m, 2, 81)), 6400 * (wh(m, 3, 81) - .5) * g, 6400 * (wh(m, 4, 81) - .5) * g]; } return k; }
/** 第 u 圈处的东、北（面内坐标，米）。整数圈在最南边，往东走，逆时针 */
export function loopAt(u: number): [number, number] {
  const m = Math.max(0, Math.floor(u * 2)), t = u * 2 - m, s = t * t * (3 - 2 * t), p = knot(m), q = knot(m + 1), g = u * 2 * Math.PI, v = (i: number) => p[i] + (q[i] - p[i]) * s; return [BX + FIRST + PUSH * u ** 1.5 + v(3) + v(0) * Math.sin(g), BY + v(2) - v(1) * Math.cos(g)];
}
/** 从塔脚到第一圈的一段：先往东，再弯到第一圈的最南边 */ const LEAD0 = 900, LEAD = FIRST - LEAD0; const leadY = (d: number) => { const t = clamp((d - LEAD0) / LEAD); return BY - knot(0)[1] * t * t * (3 - 2 * t); };
/** 断口：连着几格一起缺，越往东缺得越多 */
const lost = (i: number) => wh(i, 0, 31) < .07 + .46 * clamp(i / (TURNS * 8)) && i > 5;
const gap = (x: number): number => { const q = x / CELL, i = Math.floor(q), f = q - i; if (!lost(i)) return 1; return 1 - Math.min(lost(i - 1) ? 1 : smooth(0, .02, f), lost(i + 1) ? 1 : smooth(1, .98, f)); };
/** 一条主缆：里程 x（名义米）→ 面内坐标；live 是这一处还在不在 */
export interface Strand { id: string; x0: number; x1: number; pos(x: number): [number, number]; live(x: number): number }
export const STRANDS: readonly Strand[] = [
  { id: 'loops', x0: 0, x1: TURNS * TURN, pos: x => loopAt(x / TURN), live: gap },
  { id: 'lead', x0: 0, x1: LEAD, pos: x => [BX + LEAD0 + x, leadY(LEAD0 + x)], live: () => 1 },
];
/** 主缆半径、沟边翻起的沙石 */ export const CABLE = { r: 150, berm: 430, wide: 1500, high: 34 } as const;
/** 离主缆中线多远（米）、那一处的里程 x、在不在、是哪一条。附近没有时 d 是 1e9 */
export const CB = { d: 1e9, x: 0, live: 0, k: 0 };
/** 绳圈占的带子有多宽 */ const BAND = 20.6 * KM, REACH = 20.2 * KM;
const turnsAt = (d: number) => Math.max(0, (d - FIRST) / PUSH) ** (2 / 3);
/** 离得最近的一段主缆。断掉的段不算 */
export function cableAt(x: number, y: number): void {
  CB.d = 1e9; CB.live = 0; const d = x - BX, v = y - BY; if (Math.abs(v) > BAND || d < 0 || d > 2.06e6) return; if (d > LEAD0 - 300 && d < FIRST) { const h = y - leadY(d), sl = (leadY(d + 60) - leadY(d - 60)) / 120; CB.d = Math.abs(h) / Math.hypot(1, sl); CB.x = d - LEAD0; CB.k = 1; CB.live = 1; }
  const n0 = Math.floor(turnsAt(d - REACH)), n1 = Math.min(TURNS - 1, Math.floor(turnsAt(d + REACH))); for (let m = n0 * 2; m < n1 * 2 + 2; m++) {
    const h = m & 1, p = knot(m), q = knot(m + 1), u0 = (m + .5) / 2; if (Math.abs(d - FIRST - PUSH * u0 ** 1.5 - p[3]) > Math.max(p[0], q[0]) + 13 * KM) continue;
    /* 先按角度猜一个位置，再顺着曲线挪两次 */ let t = .5; for (let i = 0; i < 3; i++) { const s = t * t * (3 - 2 * t), X = d - FIRST - PUSH * ((m + t) / 2) ** 1.5 - p[3] - (q[3] - p[3]) * s, Y = v - p[2] - (q[2] - p[2]) * s, g = Math.atan2(X / (p[0] + (q[0] - p[0]) * s), -Y / (p[1] + (q[1] - p[1]) * s)) / Math.PI; t = h ? g < 0 ? 1 + g : g > .5 ? 0 : 1 : g > 0 ? g : g > -.5 ? 0 : 1; }
    let c = loopAt((m + t) / 2); for (let i = 0; i < 2; i++) { const e = loopAt((m + t + .004) / 2), tx = (e[0] - c[0]) / .004, ty = (e[1] - c[1]) / .004; t = clamp(t + ((x - c[0]) * tx + (y - c[1]) * ty) / (tx * tx + ty * ty)); c = loopAt((m + Math.min(t, .99999)) / 2); }
    const D = Math.hypot(x - c[0], y - c[1]), u = (m + t) / 2; if (D >= CB.d) continue; const l = gap(u * TURN); if (l <= 0) continue; CB.d = D; CB.x = u * TURN; CB.k = 0; CB.live = l;
  }
}

// ───────── 一圈压着一圈 ─────────
/** 每四百米一个样点：后落的压在先落的上面，要抬高多少米 */ const STEP = TURN / 200; let lifts: Float32Array | undefined;
function pile(): Float32Array {
  if (lifts) return lifts; const N = TURNS * 200 + 1, o = new Float32Array(N), px = new Float64Array(N), py = new Float64Array(N), G = 500, cell = new Map<number, number[]>(), key = (i: number, j: number) => i * 8192 + j, on = (i: number) => gap(i * STEP) > .5, up = 165, fall = .24 * STEP;
  for (let i = 0; i < N; i++) { const p = loopAt(i / 200); px[i] = p[0] - BX; py[i] = p[1] - BY + BAND; }
  for (let b = 0; b < N; b += 50) { const e = Math.min(N, b + 50); for (let i = b; i < e; i++) { if (!on(i)) continue; const I = Math.floor(px[i] / G), J = Math.floor(py[i] / G); let h = 0; for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) for (const j of cell.get(key(I + a, J + c)) ?? []) { const d = Math.hypot(px[i] - px[j], py[i] - py[j]); if (d < 460) h = Math.max(h, o[j] + up * smooth(460, 260, d)); } o[i] = h; }
    for (let i = Math.max(1, b - 30); i < e; i++) o[i] = Math.max(o[i], o[i - 1] - fall); for (let i = e - 2; i >= Math.max(0, b - 30); i--) o[i] = Math.max(o[i], o[i + 1] - fall);
    for (let i = b; i < e; i++) if (on(i)) { const k = key(Math.floor(px[i] / G), Math.floor(py[i] / G)), l = cell.get(k); if (l) l.push(i); else cell.set(k, [i]); } }
  return lifts = o;
}
/** 里程 x 处的主缆架在别的圈上面，中线比贴地时高多少米 */
export function liftAt(k: number, x: number): number { if (k) return 0; const o = pile(), u = clamp(x / STEP, 0, o.length - 1.001), i = u | 0, f = u - i, s = f * f * (3 - 2 * f); return o[i] * (1 - s) + o[i + 1] * s; }

// ───────── 零散的残段 ─────────
/** 绕过地球又掉回来的部分：烧剩的外壳和残段，各砸一个坑。每十三公里一格，赤道附近多，越往南北越少 */
export const SCRAP = 13107.2;
export interface Scrap { x: number; y: number; /** 坑的半径 */ r: number; seed: number }
/** 这一格里有没有残段。dry 是这里算不算大荒漠（0–1） */
export function scrapAt(i: number, j: number, dry: number): Scrap | undefined { const y = (j + .5) * SCRAP, p = .10 + .42 * Math.exp(-(((y - BY) / 4.2e5) ** 2)); if (wh(i, j, 91) >= p * dry) return; const h = wh(i, j, 92); return { x: (i + .5 + .62 * (wh(i, j, 93) - .5)) * SCRAP, y: (j + .5 + .62 * (wh(i, j, 94) - .5)) * SCRAP, r: 130 + 520 * h * h, seed: (wh(i, j, 95) * 1e6 | 0) + 1 }; }

// ───────── 着色器 ─────────
const F = (v: number) => { const s = v.toPrecision(9), q = /[.e]/.test(s) ? s : s + '.'; return v < 0 ? `(${q})` : q; };
/** 要接在 wh 的后面。cableD：x 离主缆多远，y 在不在；scrapD：x 离坑心多远（坑半径的几倍），y 朝哪边的随机数 */
export const cableGLSL = /* glsl */`
vec4 ckn(int m){float n=float(m)*.5,r=13000.-6000.*exp(-n/4.),g=min(1.,n/5.);return vec4(r*(.66+.62*wh(ivec2(m,1),81)),r*(.64+.62*wh(ivec2(m,2),81)),6400.*(wh(ivec2(m,3),81)-.5)*g,6400.*(wh(ivec2(m,4),81)-.5)*g);}
bool clost(int i){return i>5&&wh(ivec2(i,0),31)<.07+.46*clamp(float(i)/${F(TURNS * 8)},0.,1.);}
float cgap(float u){float q=u*8.,i=floor(q),f=q-i;int I=int(i);if(!clost(I))return 1.;return 1.-min(clost(I-1)?1.:smoothstep(0.,.02,f),clost(I+1)?1.:smoothstep(1.,.98,f));}
vec2 ccv(vec4 k,vec4 q,float f,float t,bool h){vec4 c=mix(k,q,t*t*(3.-2.*t));float u=(f+t)*.5,g=3.14159265*t+(h?3.14159265:0.);return vec2(${F(FIRST)}+${F(PUSH)}*u*sqrt(u)+c.w+c.x*sin(g),c.z-c.y*cos(g));}
vec2 cableD(vec2 P){vec2 o=vec2(1e9,0.);float d=P.x-${F(BX)},v=P.y-${F(BY)};if(abs(v)>${F(BAND)}||d<0.||d>2.06e6)return o;
 if(d>${F(LEAD0 - 300)}&&d<${F(FIRST)}){float t=clamp((d-${F(LEAD0)})/${F(LEAD)},0.,1.),B=ckn(0).y;o=vec2(abs(v+B*t*t*(3.-2.*t))/length(vec2(1.,B*6.*t*(1.-t)/${F(LEAD)})),1.);}
 int n0=int(pow(max(0.,(d-${F(FIRST + REACH)})/${F(PUSH)}),.6666667)),n1=min(${TURNS - 1},int(pow(max(0.,(d-${F(FIRST - REACH)})/${F(PUSH)}),.6666667)));vec4 p=ckn(n0*2);
 for(int m=n0*2;m<n1*2+2&&m<n0*2+26;m++){vec4 q=ckn(m+1),k=p;p=q;bool h=(m&1)==1;float t=.5,f=float(m);if(abs(d-${F(FIRST)}-${F(PUSH)}*pow((f+.5)*.5,1.5)-k.w)>max(k.x,q.x)+13000.)continue;
  for(int i=0;i<3;i++){vec4 c=mix(k,q,t*t*(3.-2.*t));float u=(f+t)*.5,g=atan((d-${F(FIRST)}-${F(PUSH)}*u*sqrt(u)-c.w)/c.x,(c.z-v)/c.y)*.318309886;t=h?(g<0.?1.+g:g>.5?0.:1.):(g>0.?g:g>-.5?0.:1.);}
  vec2 C=ccv(k,q,f,t,h);for(int i=0;i<2;i++){vec2 T=(ccv(k,q,f,t+.004,h)-C)/.004;t=clamp(t+dot(vec2(d,v)-C,T)/dot(T,T),0.,1.);C=ccv(k,q,f,t,h);}
  float D=length(vec2(d,v)-C);if(D<o.x){float l=cgap((f+t)*.5);if(l>0.)o=vec2(D,l);}}
 return o;}
vec3 scrapD(vec2 P,float dry){ivec2 c=ivec2(floor(P/${F(SCRAP)}));float y=((float(c.y)+.5)*${F(SCRAP)}-${F(BY)})/4.2e5;if(wh(c,91)>=(.10+.42*exp(-y*y))*dry)return vec3(99.,0.,0.);float h=wh(c,92),r=130.+520.*h*h;vec2 a=P-(vec2(c)+.5+.62*(vec2(wh(c,93),wh(c,94))-.5))*${F(SCRAP)};return vec3(length(a)/r,atan(a.y,a.x),r);}
`;
