// 沙丘的地形。风一直从东北方向吹来，丘脊都大致朝一个方向：迎风的一面缓，背风的一面是三十度上下的滑沙坡。
// 三级大小叠在一起：两三公里一道、五六十米高的沙山；四百来米一道、十几米高的沙丘；六十米一道、一两米高的小丘。更小的沙纹在着色器里。
// 沙薄的地方沙丘连不成片，散成一座座新月形的小丘，中间露出戈壁。依据：成片的沙丘（302、359、443）；大小和走向是推测。
import { clamp, G, gnoise3, smooth } from './noise.ts';
const n3 = (x: number, y: number, k: number) => { gnoise3(x, y, k); return G.v; }, KX = 111320 * Math.cos(39 * Math.PI / 180), KY = 111195;
/** 风往哪边吹（东、北） */ export const WIND = [-.82, -.572] as const;
/** 一道丘脊的断面，0–1：t 是从迎风坡脚算起的位置，lee 是背风坡占几成 */
const ridge = (p: number, lee: number): number => { const t = p - Math.floor(p); if (t < 1 - lee) { const s = t / (1 - lee); return s * (.45 + .55 * s); } const q = (1 - t) / lee; return q * (1.12 - .12 * q); };
/** 月牙：把噪声的负半边翻上来，折痕收圆一点 */ const fold = (a: number): number => Math.sqrt(a * a + .0025);
/** 结果：沙丘比原来的地面高多少米，沙盖住地面的几成 */ export const DU = { h: 0, cover: 0 };
/** w 是沙有多厚（0–1），detail 是能表现的最小波长（米）；看不清的那一级换成平均高度 */
export function dunes(lon: number, lat: number, w: number, detail: number): void {
  const x = lon * KX, y = lat * KY, u = x * WIND[0] + y * WIND[1], v = y * WIND[0] - x * WIND[1], full = smooth(.22, .8, w); let big = 0, h = -11 * (1 - full) + 3.5 * full;
  const fa = smooth(detail, detail * 2, 1500), fb = smooth(detail, detail * 2, 240), fc = smooth(detail, detail * 2, 40), hang = clamp(.5 + 1.2 * n3(u / 5200, v / 9000, 5.7));
  if (full > 0) { /* 沙山的走向和小一级的沙丘错开十来度 */ const ua = u + .22 * v, H = 84 * (.25 + .75 * hang) * full, a = fa > 0 ? ridge(ua / 2700 + .60 * n3(ua / 8000, v / 13000, 1.3) + .42 * fold(n3(v / 3600, ua / 9000, 2.1)), .12) * clamp(.72 + .95 * n3(v / 4200, ua / 5200, 3.9), .12, 1) : 0; big = H * (a * fa + .34 * (1 - fa)); }
  { /* 丘脊由一段段月牙连成，两角顺着风往前伸；有的地方低下去、断开 */ const H = 17 * clamp(.62 + .75 * n3(u / 900, v / 1500, 7.2), .16, 1) * (.75 + .45 * hang), b = fb > 0 ? ridge(u / 430 + .55 * n3(u / 1500, v / 1700, 8.8) + .58 * fold(n3(v / 390, u / 1500, 9.4)) + .36 * fold(n3(v / 1300, u / 3100, 6.1)), .085) * clamp(.80 + 1.15 * n3(v / 520, u / 760, 4.4), .1, 1.25) : 0; h += H * (b * fb + .37 * (1 - fb)); }
  if (fc > 0) { const k = smooth(-.12, .32, n3(u / 340, v / 420, 14.8)); if (k > 0) h += (1.5 * ridge(u / 58 + .55 * n3(u / 190, v / 210, 12.6) + .5 * fold(n3(v / 62, u / 230, 13.1)), .16) - .5) * k * fc * smooth(0, 4, h); }
  /* 坡脚收成圆的，不要折线 */ const body = h > 1.2 ? h : h < -1.2 ? 0 : (h + 1.2) ** 2 / 4.8; DU.h = big + body; const c = smooth(.1, 1.1, body), m = smooth(.12, .62, w); DU.cover = c * fb + m * (1 - fb);
}
