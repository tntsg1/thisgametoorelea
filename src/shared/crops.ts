// 锦川平原上的田。两种：早年各个庄园自己开的零碎田和果林（613 以前，575），614 起由奇点城往外铺开的大片规整农田，902 时铺满平原，九月，稻子全黄了（902）。
// 这里算每个地方“归不归哪座庄园”“第几批开垦”，主线程把它和平原的范围做成一张小图给地面着色器；田块、田埂、水渠由着色器画，近处的庄稼由植被系统画。
// 写到的只有奇点城、尘埃镇、希望镇一带有田，马夫镇周围到 942 还是无人的荒野。其余庄园的位置、开垦的先后是推测。
import { FOOT, level, rim } from './basin.ts';
import { HV } from './heaven.data.ts';
import { clamp, G, gnoise3, hash3, smooth } from './noise.ts';
import { LX } from './sands.ts';
import { WS } from './waste.ts';
/** 小图的范围和大小，每格约一公里六 */ export const FM = { w: 128, h: 256, lon0: 106.86, lon1: 108.94, lat0: 23.6, lat1: 27.3 } as const;
/** 地面着色器里四块小图拼成一张：整张多大，这一块从第几列开始，落霞那一块（sands.ts）、大荒漠那一块（waste.ts）从第几列开始 */ export const AT = { w: HV.w + 24 + FM.w + LX.w + WS.w, h: Math.max(HV.h, FM.h, LX.h, WS.h), x: HV.w + 8, lx: HV.w + 16 + FM.w, ws: HV.w + 24 + FM.w + LX.w } as const;
const KX = 100, KY = 111.195, n3 = (x: number, y: number, k: number) => { gnoise3(x, y, k); return G.v; }, far = (lon: number, lat: number, a: number, b: number) => Math.hypot((lon - a) * KX, (lat - b) * KY);
/** 场地自己管地面的地方：经度、纬度、公里。田不画进去 */ const OWN: readonly (readonly [number, number, number])[] = [[107.6, 26.35, 8.2], [107.85, 26.345, 2.5], [107.48, 26.8, 3.3], [107.78, 26.8, .75], [107.781, 26.782, .95], [108, 25, 1.1], [107.972, 24.04, 5.6]];
/** 尘埃镇北面的森林（568 章载具开不进去的那一片）里不开田。范围和着色器里的 northWood、world/hills.ts 一致 */
export const wood = (lon: number, lat: number): number => { const x = (lon - 107.48) * 99.2, n = (lat - 26.8) * KY; return n < 1 || n > 34 ? 0 : smooth(1.6, 3, n + 1.2 * n3(lon * 20, lat * 22, 41.7)) * smooth(-27, -20, x) * smooth(22, 16, x); };
/** 庄园：经度、纬度、田的半径（公里）。前四座是书里写到的，其余按十七八公里一座散开，推测 */
export const ESTATES: readonly (readonly [number, number, number])[] = (() => {
  const o: [number, number, number][] = [[107.85, 26.35, 7.5], [107.48, 26.8, 6], [107.78, 26.8, 4], [107.78, 26.745, 3.4]];
  for (let j = 0; j < 14; j++) for (let i = 0; i < 12; i++) { const h = (k: number) => hash3(i, j, 700 + k), lon = 106.95 + (i + .5 + (j % 2) * .5 + .62 * (h(1) - .5)) * .172, lat = 25.32 + (j + .5 + .62 * (h(2) - .5)) * .152; if (h(3) < .16 || lat > 27.1 || rim(lon, lat) > -1.5 || far(lon, lat, 107.6, 26.35) < 17 || o.some(e => far(lon, lat, e[0], e[1]) < e[2] + 7)) continue; o.push([lon, lat, 2.4 + 3 * h(4)]); }
  return o.filter((e, i) => i < 4 || wood(e[0], e[1]) < .3);
})();
const T = [[614, 0], [618, .06], [640, .14], [700, .36], [728, .52], [764, .64], [816, .8], [860, .93], [890, 1.04]] as const, GOLD = [[524, .32], [613, .32], [614, 0], [764, .02], [830, .12], [870, .5], [897, 1], [916, 1], [960, .75], [1010, .5]] as const, BARE = [[524, .12], [613, .16], [614, .85], [620, .7], [640, .12], [700, .03], [890, .02], [903, .05], [916, .22], [960, .7], [1010, .8]] as const;
const lerp = (A: readonly (readonly [number, number])[], v: number) => { if (v <= A[0][0]) return A[0][1]; for (let i = 1; i < A.length; i++) if (v <= A[i][0]) { const [a, p] = A[i - 1], [b, q] = A[i]; return p + (q - p) * (v - a) / (b - a); } return A[A.length - 1][1]; };
/** 这一章的样子：规整农田开垦到第几批（0–1，越大越多）；稻子黄了几成；翻过或者收割过的占几成。614 准备春耕，902 是九月，中间按一季稻排，推测 */
export const season = (ch: number): [number, number, number] => [ch < 614 ? -1 : lerp(T, ch), lerp(GOLD, ch), lerp(BARE, ch)];
/** 一处离庄园多近（1 在庄园边上，0 在田外面）、第几批开垦（0–1，1.25 表示一直没开） */
export function tilth(lon: number, lat: number): [number, number] {
  let a = 0; for (const [x, y, r] of ESTATES) { const d = far(lon, lat, x, y); if (d < r * 1.6) a = Math.max(a, clamp(1 - d / r * .5 + .16 * n3(lon * 31, lat * 34, 12.3))); }
  let b = Math.min(.93, .02 + far(lon, lat, 107.85, 26.35) / 82, .16 + far(lon, lat, 107.48, 26.8) / 62, .13 + far(lon, lat, 107.78, 26.8) / 62) + .10 * n3(lon * 9, lat * 10, 5.7) + .5 * smooth(25.62, 25.22, lat) /* 往南是荒野 */; b = Math.min(b, .45 + .12 * far(lon, lat, 108, 25)) /* 马夫镇边上的一小圈 */; const w = far(lon, lat, 107.94, 24.03); b = Math.min(b, .86 + Math.max(0, w - 7) * .06) /* 卫府城外沿河的田（910） */;
  for (const [x, y, r] of OWN) { const d = far(lon, lat, x, y); if (d < r + 1.2) { const k = smooth(r, r + 1.2, d); a *= k; b = 1.25 + (b - 1.25) * k; } } const f = 1 - wood(lon, lat); a *= f; b = 1.25 + (b - 1.25) * f; return [a, clamp(b, 0, 1.25)];
}
/** 小图的一行：平原的程度、地面大约多高（两米半一档）、庄园、第几批 */
export function farmRow(j: number, o: Uint8Array): void {
  const lat = FM.lat1 - (j + .5) / FM.h * (FM.lat1 - FM.lat0); for (let i = 0; i < FM.w; i++) { const lon = FM.lon0 + (i + .5) / FM.w * (FM.lon1 - FM.lon0), e = rim(lon, lat), k = i * 4; o[k] = o[k + 1] = o[k + 2] = 0; o[k + 3] = 255; if (e >= FOOT) continue; const [a, b0] = e < 15 ? tilth(lon, lat) : [0, 1.25], /* 往山边参差地散掉，中间留着几片没开的丘陵和林子 */ q = n3(lon * 7, lat * 7.8, 9.1), v = n3(lon * 26, lat * 29, 4.4), b = b0 + (1.25 - Math.min(1.25, b0)) * Math.max(smooth(-3, 3, e + 6 + 11 * q + 5 * v), smooth(.24, .36, n3(lon * 11, lat * 12.2, 33.3) + .3 * v)); o[k] = Math.round(255 * (1 - clamp(e / FOOT))); o[k + 1] = Math.round(clamp(level(lon, lat) / 637.5) * 255); o[k + 2] = Math.round(a * 255); o[k + 3] = Math.round(clamp((b + .035 * Math.max(0, e)) / 1.25) * 255); /* 越往山边开得越晚 */ }
}
/** 着色器：取小图；画田。返回写进 cW（庄稼）、cT（果树、林带）、cL（路和土埂）、cH（庄稼多高）、cC（颜色） */
export const CROPS_GLSL = /* glsl */`
vec4 plainT(vec2 p){vec2 q=(p-vec2(${(FM.lon0 * Math.PI / 180).toFixed(7)},${(FM.lat0 * Math.PI / 180).toFixed(7)}))/vec2(${((FM.lon1 - FM.lon0) * Math.PI / 180).toFixed(8)},${((FM.lat1 - FM.lat0) * Math.PI / 180).toFixed(8)});if(q.x<=0.||q.y<=0.||q.x>=1.||q.y>=1.)return vec4(0,0,0,1);return textureLod(tHv,(vec2(${AT.x}.5,.5)+vec2(q.x,1.-q.y)*vec2(${FM.w - 1}.,${FM.h - 1}.))/vec2(${AT.w}.,${AT.h}.),0.);}
float cW,cT,cL,cH;vec3 cC;
float lnA(float d,float w,float fp){float a=.12+fp*.6;return smoothstep(w+a,w-a,d)*min(1.,w*2.4/fp);}
/* ok：平不平、是不是平原、离水远不远。k：离庄园多近、第几批 */
void crops(vec2 m,vec2 k,float ok,vec4 n0,vec4 n1,vec4 n2,vec4 n3,float fp){
 cW=cT=cL=cH=0.;cC=vec3(0);/* 田中间留着一片片树林和水塘边的草地 */float gv=smoothstep(.60,.65,n2.y*.60+n1.z*.40);ok*=1.-gv;if(ok<.01)return;
 float r=floor(n0.z*5.+n1.z*4.),a=r*1.9+.4,ca=cos(a),sa=sin(a),pf=1.-smoothstep(45.,190.,fp),fr=smoothstep(60.,420.,fp),/* 几百公里高：一片片深浅不同，十来公里一换 */tn=mix(1.,.70+.62*smoothstep(.25,.75,n1.x*.45+n2.z*.25+n0.y*.30),.35+.45*fr),bA=smoothstep(.3,.8,uFm.y);vec2 g=vec2(ca*m.x+sa*m.y,ca*m.y-sa*m.x);
 vec3 bare=mix(vec3(.105,.074,.047),vec3(.168,.130,.066),bA);float gA=clamp(uFm.y*1.7-.35,0.,1.);
 /* 614 以后：八百多米一个大格，路、水渠、林带沿着大格走，里面切成四百三十米长、一百米宽的条田 */
 if(uFm.x>0.&&k.y<.98){const vec2 BK=vec2(1290.,864.),W=vec2(430.,108.);vec2 b=floor(g/BK),hb=h22(b+r*7.),eb=(.5-abs(fract(g/BK)-.5))*BK;float w=.02+.05*(1.-pf)+.10*fr,q=k.y*1.25+(mix(.5,hb.x,pf)-.5)*.17+(n1.y-.5)*.34+(n0.w-.5)*.2+(n2.x-.5)*.25*(1.-pf),nw=smoothstep(-w,w,uFm.x-q)*ok*(1.-(.20*(1.-pf)+.42*fr)*smoothstep(.30,.72,n1.w*.5+n2.w*.5));
  if(nw>.004){vec2 c=floor(g/W),e=(.5-abs(fract(g/W)-.5))*W,h=mix(vec2(.5),h22(c+r*17.+3.),pf);float be=min(eb.x,eb.y),ed=min(e.x,e.y),gd=mix(gA,clamp(uFm.y*1.7-h.y*.7,0.,1.),pf),br=mix(uFm.z,smoothstep(h.x-.05,h.x+.05,uFm.z*1.1-.05),pf),lf=1.-smoothstep(12.,60.,fp);
   float rd=lnA(be,3.1,fp),dt=lnA(abs(be-7.2),1.5,fp),bt=step(.5,hb.y)*(hb.y>.8?step(eb.x,eb.y)*step(fract(g.x/BK.x),.5):step(eb.y,eb.x)*step(fract(g.y/BK.y),.5))*smoothstep(8.5,10.5,be)*smoothstep(33.,30.,be)*lf,bu=lnA(ed,.7,fp)*lf;
   vec3 grn=mix(vec3(.034,.072,.019),vec3(.062,.100,.026),h.x),yel=mix(vec3(.158,.119,.021),vec3(.214,.156,.034),h.x*.6+h.y*.4);/* 熟得晚的几块还带青 */yel=mix(yel,vec3(.112,.112,.024),smoothstep(.74,.84,fract(h.x*7.3+h.y*3.1))*.8*pf+.12*(1.-pf));cC=mix(mix(grn,yel,gd),bare*(.8+.4*h.y),br);/* 很高的地方看：一片熟透、一片还青、一片刚收 */cC=mix(cC,mix(grn*1.15,bare*1.1,smoothstep(.45,.6,n0.z*.5+n1.x*.5)),fr*(.18+.62*smoothstep(.42,.60,n0.y*.6+n1.z*.4)));cC*=(.80+.24*n3.x+.16*n2.w)*tn;/* 收割机、插秧机走出来的一道道 */cC*=mix(1.,.80+.40*smoothstep(.2,.8,.5+.5*cos(g.y*1.0472)),.30*(1.-smoothstep(1.2,3.,fp)));
   cH=(1.-br)*mix(.55,.95,smoothstep(0.,.5,gd))+br*.24*bA;float ln=max(max(rd,dt),max(bt,bu*.9));cW=nw*(1.-ln);cL=nw*rd;cT=nw*bt*(1.-max(rd,dt));/* 水渠：细细一条深色的草 */cC=mix(cC,vec3(.022,.036,.016),dt*.8);if(dt>.5){cW=nw*(1.-rd);cH=.35;}}}
 /* 庄园自己开的零碎田：大小不一，歪歪斜斜，有稻子、玉米和菜、果树，也有撂荒的 */
 if(k.x>.02&&cW+cL+cT<.99){float ow=smoothstep(.44-.16*fr,.60+.16*fr,k.x+(n1.x-.5)*(.55+.5*fr)+(n2.y-.5)*.40)*ok*(1.-min(1.,cW+cL+cT));
  if(ow>.004){vec2 q=g+(n3.xy-.5)*16.+(n2.xw-.5)*90.,w=vec2(96.+60.*fract(r*.37),46.+34.*fract(r*.61));float row=floor(q.y/w.y);q.x+=h22(vec2(row,r)).x*w.x;vec2 c=vec2(floor(q.x/w.x),row),e=(.5-abs(fract(q/w)-.5))*w,h=h22(c+r*11.+5.);float ed=min(e.x,e.y),f1=1.-smoothstep(16.,60.,fp),ty=h.x,gd=mix(gA,clamp(uFm.y*1.7-h.y*.7,0.,1.),f1),br=smoothstep(h.y-.05,h.y+.05,uFm.z);
   float orc=step(ty,.24),veg=step(.58,ty)*step(ty,.78),fal=step(.90,ty),bu=lnA(ed,1.1,fp),ro=mix(.45,smoothstep(.30,.60,.5+.5*cos((g.y+(n3.x-.5)*2.5)*.8055)/* 果树一行行是直的 */),1.-smoothstep(1.5,3.5,fp));
   vec3 grn=mix(vec3(.038,.074,.020),vec3(.068,.098,.028),h.y),yel=mix(vec3(.150,.112,.022),vec3(.205,.150,.036),h.y),vg=mix(vec3(.030,.066,.020),vec3(.052,.078,.030),h.y),av=mix(mix(grn,yel,gA),bare,uFm.z)*.6+vg*.4;
   vec3 c1=mix(mix(mix(grn,yel,gd),bare,br),vg,veg);c1=mix(c1,vec3(.046,.066,.024),orc);c1=mix(av,c1,f1)*(.78+.26*n3.x+.18*n3.w)*tn;float ho=mix(mix(.85,.45,veg)*(1.-br*(1.-veg)),.16,orc);
   float kp=mix(.86,1.-fal,f1),cw=ow*kp*(1.-bu*.9);cC=mix(cC,c1,cw/max(cW+cw,1e-3));cH=mix(cH,ho,cw/max(cW+cw,1e-3));cW+=cw*(1.-orc*ro*f1);cT=max(cT,ow*mix(.10,orc*ro*.9,f1));cL=max(cL,ow*bu*f1*.55);}}
}`;
