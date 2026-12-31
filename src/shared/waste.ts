// 大荒漠的地面：荒漠、沙海、废城、旧太空电梯掉下来的主缆。后台线程、主线程、着色器用同一套公式，所以地上画的废城和立体的楼、沟和主缆都对得上。
// 依据：四大工业区围着太空电梯，是铺开一千多公里的城市群（502、702）；百米宽的公路和轨道残骸把大地切成网格，一半是楼，一半是沙漠（502）；沙丘埋掉城市群，只剩断壁残垣（986）；
// 沙子夹着铁锈（805）；取水要打百米深的井（516）；三年战争时电梯塌了，碎片遍布大荒漠（389、766）。四区的边界、网格的大小、主缆怎么落的是推测。
import { BASE, BX, BY, CABLE, cableAt, CB, cableGLSL, liftAt, SCRAP, scrapAt, STRANDS, wh } from './cable.ts';
import { R } from './geo.ts';
import { held, heldGLSL } from './kaituo.ts';
import { ltDense, ltDenseGLSL } from './letu.ts';
import { zoneGLSL } from './zone.ts';
import { inflateSync } from 'three/examples/jsm/libs/fflate.module.js';
import { clamp, G, gnoise3, smooth } from './noise.ts';
import { WD } from './waste.data.ts';
type P = readonly [number, number];
/** 小图的范围和大小，每格约二十四公里：荒漠、沙有多厚、废城多密、离主缆近不近 */
export const WS = { w: 384, h: 352, lon0: -21, lon1: 61, lat0: -36.5, lat1: 37.5 } as const;
const n3 = (x: number, y: number, k: number) => { gnoise3(x, y, k); return G.v; };
export { BASE, CABLE, cableAt, CB, held, liftAt, SCRAP, scrapAt, STRANDS, wh };
/** 四大工业区的中心、大小（度）和基座连着的走廊 */
export const ZONES: readonly { id: string; at: P; r: P }[] = [{ id: 'ind_west', at: [4, 10.4], r: [6.2, 3.4] }, { id: 'ind_north', at: [22, 14.4], r: [5.4, 3.6] }, { id: 'ind_south', at: [26, -13], r: [5.4, 4.2] }, { id: 'ind_east', at: [35.8, 6], r: [4.8, 3.4] }];
let map: Uint8Array | undefined;
/** 小图：每格四个数。world/waste.ts 算好存在 waste.data.ts 里（按列逐差、六位），第一次用到时解开 */
export function wasteMap(): Uint8Array {
  if (map) return map; const q = atob(WD), z = new Uint8Array(q.length); for (let i = 0; i < z.length; i++) z[i] = q.charCodeAt(i); const a = inflateSync(z), N = WS.w * WS.h, o = new Uint8Array(N * 4);
  for (let k = 0; k < 4; k++) for (let i = 0, v = 0; i < N; i++) { v = i % WS.w ? v + a[k * N + i] & 63 : a[k * N + i]; o[i * 4 + k] = v * 255 / 63 + .5; } return map = o;
}
const W4 = [0, 0, 0, 0];
/** 一处的荒漠、沙有多厚、废城多密、离主缆近不近（0–1）。数组是共用的，用完就取 */
export function wasteAt(lon: number, lat: number): number[] {
  const x = (lon - WS.lon0) / (WS.lon1 - WS.lon0) * WS.w - .5, y = (WS.lat1 - lat) / (WS.lat1 - WS.lat0) * WS.h - .5; if (!(x > 0 && y > 0 && x < WS.w - 1 && y < WS.h - 1)) { W4.fill(0); return W4; }
  const m = map ?? wasteMap(), i = x | 0, j = y | 0, u = x - i, v = y - j, k = (j * WS.w + i) * 4, n = k + WS.w * 4; for (let q = 0; q < 4; q++) W4[q] = ((m[k + q] * (1 - u) + m[k + 4 + q] * u) * (1 - v) + (m[n + q] * (1 - u) + m[n + 4 + q] * u) * v) / 255; return W4;
}

// ───────── 面内坐标 ─────────
// 西经四十五度到东经四十五度都在立方体球面的同一个面上（cube.ts 的第 4 面）。面内坐标（米）和着色器里的 m 是同一个数，只差整周期
export const faceXY = (lon: number, lat: number): [number, number] => { const a = lon * Math.PI / 180, b = lat * Math.PI / 180; return [a * R, Math.atan(Math.tan(b) / Math.cos(a)) * R]; };
export const faceLL = (x: number, y: number): [number, number] => { const a = x / R; return [a * 180 / Math.PI, Math.atan(Math.tan(y / R) * Math.cos(a)) * 180 / Math.PI]; };
/** 在这个面上 */ export const onFace = (lon: number): boolean => Math.abs(lon) < 44.9;

// ───────── 废城的网格 ─────────
/** 大区、街区的边长：是坐标周期的整数分之一，转过 3∶4 的角度以后仍然整除，所以整片大陆连得上 */
export const SEC = 26214.4, TILE = 3276.8, BLOCK = 409.6;
/** 平滑的格点噪声，0–1 */
function vn(x: number, y: number, k: number): number { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (wh(i, j, k) * (1 - u) + wh(i + 1, j, k) * u) * (1 - v) + (wh(i, j + 1, k) * (1 - u) + wh(i + 1, j + 1, k) * u) * v; }
/** 一处还立着几成的楼：U 是小图里的废城程度 */
export const standing = (x: number, y: number, U: number, whole = false): number => U < .04 ? 0 : whole ? smooth(.07, .42, U + /* 繁荣纪元，挨着电梯的城最密 */ .42 * smooth(46000, 9000, Math.hypot(x - BX, y - BY)) + (vn(x / 13107.2, y / 13107.2, 11) - .5) * .16) : Math.max(ltDense(x, y), smooth(.42, .86, U * 1.12 + (vn(x / 13107.2, y / 13107.2, 11) - .5) * .85 + (vn(x / 52428.8, y / 52428.8, 12) - .5) * .7));
/** 大区里的街道朝哪边：0 正，1、2 斜（3∶4） */
export const turnOf = (si: number, sj: number): number => { const h = wh(Math.floor(si / 2), Math.floor(sj / 2), 21); return h < .4 ? 0 : h < .7 ? 1 : 2; };
export const rot = (k: number, x: number, y: number): [number, number] => k === 0 ? [x, y] : k === 1 ? [.8 * x - .6 * y, .6 * x + .8 * y] : [.8 * x + .6 * y, -.6 * x + .8 * y];
export const unrot = (k: number, u: number, v: number): [number, number] => k === 0 ? [u, v] : k === 1 ? [.8 * u + .6 * v, -.6 * u + .8 * v] : [.8 * u - .6 * v, .6 * u + .8 * v];
/** 一个街区：0 沙，1 大厂房，2 塔楼，3 仓库，4 瓦砾 */
export const kindOf = (h: number): number => h < .30 ? 1 : h < .56 ? 2 : h < .84 ? 3 : 4;
/** 街区里分几乘几块 */ export const splitOf = (kind: number, h: number): [number, number] => kind === 1 ? h < .5 ? [1, 1] : [2, 1] : kind === 2 ? h < .4 ? [2, 2] : h < .7 ? [3, 2] : [3, 3] : kind === 3 ? h < .5 ? [2, 3] : [4, 1] : [3, 3];

// ───────── 主缆和残段砸出来的地形 ─────────
/** 主缆两边：中间压低，两边翻起一道沙石梁；架在别的圈上面的地方不碰地。返回要加多少米。算完 CB 是最近的一段主缆 */
export function furrow(lon: number, lat: number): number {
  const [x, y] = faceXY(lon, lat); cableAt(x, y); if (CB.live <= 0 || CB.d > CABLE.wide * 1.3) return 0; const a = CB.d, n = n3(x / 900, y / 900, 51.7), m = n3(x / 260, y / 260, 53.1), H = CABLE.high * (.72 + .5 * n + .2 * m), e = CABLE.berm * (1 + .22 * n), on = 1 - smooth(15, 80, liftAt(CB.k, CB.x));
  return CB.live * on * (a < e ? -14 + (H + 14) * smooth(CABLE.r * .75, e, a) : H * (1 - smooth(e, CABLE.wide * (.9 + .4 * n), a)) ** 1.6);
}
/** 残段砸出来的坑：中间一个浅碗，边上翻起一圈。dry 是这里算不算大荒漠 */
export function crater(lon: number, lat: number, dry: number): number {
  const [x, y] = faceXY(lon, lat), c = scrapAt(Math.floor(x / SCRAP), Math.floor(y / SCRAP), dry); if (!c) return 0; const d = Math.hypot(x - c.x, y - c.y) / c.r; if (d > 3) return 0; const n = n3(x / (c.r * .6), y / (c.r * .6), 57.1), q = d * (1 + .16 * n), D = c.r * .19;
  return q < 1 ? D * (1.28 * q * q - 1) * (.85 + .3 * n) : D * .28 * (1 - smooth(1, 2.6, q)) ** 1.5 * (1 + .6 * n);
}

// ───────── 着色器 ─────────
const F = (v: number) => { const s = v.toPrecision(9), q = /[.e]/.test(s) ? s : s + '.'; /* 负数加括号，不然前面有减号时会连成自减 */ return v < 0 ? `(${q})` : q; }, rad = (a: number) => (a * Math.PI / 180).toFixed(7);
/** x 是小图从第几列开始，w、h 是整张多大 */
export const wasteGLSL = (x: number, w: number, h: number): string => /* glsl */`
vec4 wasteT(vec2 p){vec2 q=(p-vec2(${rad(WS.lon0)},${rad(WS.lat0)}))/vec2(${rad(WS.lon1 - WS.lon0)},${rad(WS.lat1 - WS.lat0)});if(q.x<=0.||q.y<=0.||q.x>=1.||q.y>=1.)return vec4(0);return textureLod(tHv,(vec2(${x}.,0.)+clamp(vec2(q.x,1.-q.y)*vec2(${WS.w}.,${WS.h}.),vec2(.5),vec2(${WS.w - .5},${WS.h - .5})))/vec2(${w}.,${h}.),0.);}
float wh(ivec2 c,int k){uint h=uint(c.x)*0x1b873593u^uint(c.y)*0x2f0b4c47u^uint(k)*0x5bd1e995u;h=(h^(h>>15))*0x2c1b3c6du;h^=h>>12;h*=0x297a2d39u;h^=h>>15;return float(h>>8)/16777216.;}
float wvn(vec2 p,int k){vec2 f=floor(p);ivec2 i=ivec2(f);f=p-f;f=f*f*(3.-2.*f);return mix(mix(wh(i,k),wh(i+ivec2(1,0),k),f.x),mix(wh(i+ivec2(0,1),k),wh(i+ivec2(1,1),k),f.x),f.y);}
vec2 wrot(int k,vec2 p){return k==0?p:k==1?vec2(.8*p.x-.6*p.y,.6*p.x+.8*p.y):vec2(.8*p.x+.6*p.y,-.6*p.x+.8*p.y);}
/* 一条线在这个像素里占几成：d 离中线，w 半宽 */
float wln(float d,float w,float fp){float a=.6+fp*.6;return smoothstep(w+a,w-a,d)*min(1.,w*2.2/fp);}
/* 开拓城一带单独画的街区 */
${heldGLSL}
/* 四大工业区的核心厂区另有布局 */
${zoneGLSL}
${ltDenseGLSL}
/* 主缆、残段 */
${cableGLSL}
/* 到最近一条网格线的距离：S 是 819.2 的整数倍。u 是完整坐标（几十厘米的误差），p 是取过余的，拿它修准 */
vec2 wnear(vec2 u,vec2 p,float S){vec2 a=u-S*round(u/S);return abs(p-819.2*round((p-a)/819.2));}
/* 废城：x 路面，y 楼顶，z 楼的明暗，w 这一带有几成是城。P 是完整的面内坐标，p 是取过余的 */
vec4 wastes(vec2 P,vec2 p,float U,float fp,float E){
 vec4 o=vec4(0);if(U<.02)return o;/* 电梯基座围墙里另有布局 */vec2 bd=abs((P-vec2(${F(BX)},${F(BY)}))*vec2(${F(Math.cos(BASE.lat * Math.PI / 180))},${F(Math.cos(BASE.lon * Math.PI / 180))}));float bo=max(max(bd.x-9800.,bd.y-9800.),(bd.x+bd.y-14200.)*.7071),bp=(bd.x+bd.y)*.7071,bq=abs(bd.x-bd.y)*.7071,bm=max(bd.x,bd.y),bn=min(bd.x,bd.y);if(bm<9900.&&(bm<2900.||bn<1420.||bp<6800.&&bq<1850.||P.y<${F(BY)}&&bd.x<2320.&&bd.y>5200.&&bd.y<9100.||P.y<${F(BY)}&&P.x>${F(BX)}&&bd.x>1800.&&bd.x<6700.&&bd.y>8200.&&bd.y<8800.)||bo>-260.&&bo<330.)return o;float zd=zoneD(P);if(zd<30.)return o;float b=E>.5?smoothstep(.07,.42,U+.42*smoothstep(46000.,9000.,length(P-vec2(${F(BX)},${F(BY)})))+(wvn(P/13107.2,11)-.5)*.16)*step(.04,U):max(ltDense(P),smoothstep(.42,.86,U*1.12+(wvn(P/13107.2,11)-.5)*.85+(wvn(P/52428.8,12)-.5)*.7))*step(.04,U);o.w=b;
 /* 大区之间百米宽的公路，两边各一条高架轨道 */vec2 s=floor(P/${F(SEC)}),e=wnear(P,p,${F(SEC)}),r0=round(P/${F(SEC)});ivec2 S=ivec2(s);
 {vec2 r=vec2(wh(ivec2(int(r0.x),S.y),22),wh(ivec2(S.x,int(r0.y)),23)),on=step(vec2(.10),r)*smoothstep(.02,.16,U);o.x=max(max(wln(e.x,55.,fp)*on.x,wln(e.y,55.,fp)*on.y),.55*max(wln(abs(e.x-150.),14.,fp)*on.x,wln(abs(e.y-150.),14.,fp)*on.y));}
 float h0=wh(ivec2(floor(s/2.)),21);int k=h0<.4?0:h0<.7?1:2;vec2 q=wrot(k,p),u=wrot(k,P);float near=smoothstep(330.,190.,min(e.x,e.y));
 {vec2 a=wnear(u,q,${F(TILE)});o.x=max(o.x,max(wln(a.x,21.,fp),wln(a.y,21.,fp))*smoothstep(.03,.3,b)*(1.-near));}
 float vis=1.-smoothstep(90.,240.,fp);if(vis>0.&&b>0.){vec2 lc=mod(q,${F(BLOCK)}),id=floor((u-lc)/${F(BLOCK)}+.5),c=min(lc,${F(BLOCK)}-lc);ivec2 I=ivec2(id);bool hd=k==0&&held(I,E);if(hd){/* 单独画的地方，两格之间的小街也归它画 */if(held(I+ivec2(lc.x<${F(BLOCK / 2)}?-1:1,0),E))c.x=1e3;if(held(I+ivec2(0,lc.y<${F(BLOCK / 2)}?-1:1),E))c.y=1e3;}if(zd<1500.){vec2 zc=(id+.5)*${F(BLOCK)};if(zoneD(k==0?zc:k==1?vec2(.8*zc.x+.6*zc.y,-.6*zc.x+.8*zc.y):vec2(.8*zc.x-.6*zc.y,.6*zc.x+.8*zc.y))<300.)hd=true;}float hb=wh(I,40+k);o.x=max(o.x,wln(min(c.x,c.y),8.,fp)*smoothstep(.08,.4,b)*(1.-near)*vis);
  if(hb<b*.94&&near<.5&&!hd){float hk=wh(I,43),hn=wh(I,44);int kd=hk<.30?1:hk<.56?2:hk<.84?3:4;vec2 n=kd==1?(hn<.5?vec2(1,1):vec2(2,1)):kd==2?(hn<.4?vec2(2,2):hn<.7?vec2(3,2):vec2(3,3)):kd==3?(hn<.5?vec2(2,3):vec2(4,1)):vec2(3,3);
   vec2 g=(lc-22.)/${F(BLOCK - 44)}*n,gi=floor(g),f=fract(g);if(g.x>0.&&g.y>0.&&g.x<n.x&&g.y<n.y){ivec2 J=I*4+ivec2(gi);float a=wh(J,50+k),h1=wh(J,53),h2=wh(J,54);if(a<(kd==4?.55:.86)){vec2 sz=kd==1?vec2(.40,.36):kd==2?vec2(.24,.22)+.12*vec2(h1,h2):kd==3?vec2(.40,.34):vec2(.25,.22)+.16*vec2(h2,h1),dd=(sz-abs(f-.5))*${F(BLOCK - 44)}/n;o.y=smoothstep(-.6*fp-.4,.6*fp+.4,min(dd.x,dd.y));o.z=kd==4?.2+.3*h1:kd==1&&h1<.74||kd==3&&h1<.46?1.+h2:.35+.6*h1;}}}}
 o.y=mix(.30*b*(1.-near),o.y,vis);o.z=mix(.62,o.z,vis);
 return o;}`;
