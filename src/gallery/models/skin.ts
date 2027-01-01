// 主线程一侧：把 Worker 算好的网格装成展台要的物体。磨损在着色器里做：棱边掉漆露出底材，凹处和朝上的面积灰。
import * as THREE from 'three';
import type { Exhibit, Finish, Kit, Lamp, MatOpt, Part, Row } from '../types.ts';
import { lin } from '../../shared/style.ts';
import type { B, Built, Chunk, V3 } from './geo.ts';
import type { GlowOpt } from './glow.ts';
import type { Glows, Kept } from './tasks.ts';
import { NEAR, kind } from './pack.ts';

export interface Skin extends MatOpt { /** 掉漆后露出的底材颜色 */ bare?: string; /** 棱边露底的强度，0 为不露 */ chip?: number; /** 积灰，0–1 */ dust?: number; dustColor?: string; /** 第二色（涂装条纹、色块） */ alt?: string; /** 纤维或拉丝：[方向 x, y, z, 粗细（米）]，木纹、皮毛、拉丝金属用 */ fiber?: [number, number, number, number]; /** 斑点尺寸（米），默认按模型大小 */ size?: number; /** 剖开时不切这种材质，用于内部的整件设备 */ whole?: boolean; /** 断面颜色，缺省按材料取 */ cap?: string; /** 透明度 */ opacity?: number; /** 皮肤纹理：[单元尺寸（米）, 起伏, 缝隙变暗, 0 鳞片 / 1 皱纹和毛孔] */ hide?: [number, number, number, number]; /** 绒光颜色，写 '' 表示不要 */ sheen?: string; /** 数码迷彩的像素边长（米）：主色、第二色和一种提亮的灰拼成方块 */ camo?: number }
/** 喷涂或刻印的字 */
export interface Mark { text: string; at: V3; /** 朝向 */ n: V3; up?: V3; /** 字高（米） */ h: number; color: string; font?: string; /** 磨掉的比例 */ worn?: number; draw?: (g: CanvasRenderingContext2D, w: number, h: number) => void; /** 宽高比，自己画图案时用 */ ratio?: number; glow?: number }
export interface Model {
  mats: Record<string, [Finish, Skin?]>; make(b: B): void | Promise<void>; rows?: Row[]; parts?: Part[]; cut?: Exhibit['cut']; slide?: Exhibit['slide']; float?: boolean; /** 从下面补的光。腹部有东西要看的飞行器用 */ under?: number; /** 合上和剖开时最多多少三角形，不写就按 pack.ts 的 LIMIT。只给少数要凑近看的大件放宽，放宽前先量帧时间 */ tris?: number; view?: Exhibit['view']; top?: number; marks?: Mark[]; /** 看得见的最小尺寸（米），控制面数，见 geo.ts 的 B.tol */ tol?: number; /** 毛发疏密，缺省 1；小于 1 时每根只用一片三角，并略加宽 */ fuzz?: number;
  /** 舱内主灯（最多 8 盏），对应真实灯具 */ lights?: Lamp[]; /** 舱内受光表的参数，见 glow.ts；false 表示不算 */ glow?: GlowOpt | false;
  /** 内部构造，剖开才画。fine 是走近才加载的细节：分成一块一块，每米超过 px 个像素时载入镜头附近的几块 */ inner?: { tol: number; make(b: B): void | Promise<void>; fine?: { tiles: { lo: V3; hi: V3; /** 这一块另用一条界线 */ px?: number }[]; near?: { tiles: number; tris: number }; px: number; tol: number; make(b: B, i: number): void | Promise<void> } };
  /** 缓慢动作；n(部件名) 取可动部件；cut 是剖开的程度，内部不跟着转的部件剖开时要停回原位 */ tick?(t: number, n: (name: string) => THREE.Object3D | undefined, cut: number): void;
}
const WEAR = /* glsl */`varying vec4 vAux;varying vec3 vON;uniform highp sampler2D uTab;float keepW=0.;vec4 uWr,uFib,uHide,T0,T1,T7,T8,T9;vec3 uBare,uDust,uAlt;void tabs(){int i=int(vAux.z*255.+.5);\n#define TB(j) texelFetch(uTab,ivec2(j,i),0)\n T0=TB(0);T1=TB(1);vec4 b=TB(2),d=TB(3),a=TB(4);uFib=TB(5);uHide=TB(6);T7=TB(7);T8=TB(8);T9=TB(9);vec4 q=TB(10);capC=q.rgb;keepW=q.w;uDet=vec4(T1.zw,T1.y,0.);uBare=b.rgb;uDust=d.rgb;uAlt=a.rgb;uWr=vec4(b.w,d.w,a.w,T8.z);}float wrM=0.,hdH=0.;vec3 h33(vec3 p){p=fract(p*vec3(.1031,.11369,.13787));p+=dot(p,p.yxz+19.19);return fract(vec3((p.x+p.y)*p.z,(p.x+p.z)*p.y,(p.y+p.z)*p.x));}
vec3 wor(vec3 x){vec3 i=floor(x),f=x-i;float a=9.,b=9.,s=0.;for(int k=0;k<27;k++){vec3 o=vec3(float(k%3),float(k/3%3),float(k/9))-1.,h=h33(i+o+37.),r=o+h*.86+.07-f;float d=dot(r,r);if(d<a){b=a;a=d;s=h.x;}else if(d<b)b=d;}return vec3(sqrt(a),sqrt(b)-sqrt(a),s);}`;
const smoothF = new Set<Finish>(['steel', 'alloy', 'paint', 'ceramic', 'gold', 'silver', 'copper', 'plastic']);
/** 每种材质在参数表里占一行，这是一行的格数 */
const COLS = 11;
/** 各种材料的断面颜色 */
const CAPS: Record<Finish, string> = { steel: '#9b978d', alloy: '#b4afa4', paint: '#a39d91', ceramic: '#cfc8ba', gold: '#b8923f', silver: '#c2c0ba', copper: '#b9713f', rubber: '#34363a', plastic: '#626b70', glass: '#7ea6a6', cloth: '#b48f48', leather: '#6a4630', skin: '#8a3f36', bone: '#d6cbb2', chitin: '#7a5638', wood: '#a88350', paper: '#cbbf9f', lamp: '#d9cfb8' };
/** 一种材质的全部参数。取值规则和单独一个材质时相同 */
const row = (k: Kit, [f, o = {}]: readonly [Finish, Skin?], R: number): number[] => {
  const metal = f === 'steel' || f === 'alloy' || f === 'gold' || f === 'silver' || f === 'copper', m = k.mat(f, { ...o, grain: o.grain ?? (smoothF.has(f) ? R * .004 : undefined), bump: o.bump ?? (smoothF.has(f) ? .05 : undefined) }), det = m.userData.det as THREE.Vector4;
  if (o.sheen !== undefined || o.hide && !o.hide[3]) { m.sheen = o.sheen ? .3 : 0; if (o.sheen) m.sheenColor.set(o.sheen); } const c = m.color, e = m.emissive, g = f === 'lamp' ? m.emissiveIntensity : 0, h = m.sheenColor;
  const q = [c.r, c.g, c.b, m.roughness, m.metalness, det.z, det.x, det.y, ...lin(o.bare ?? (metal ? '#d2d6d8' : f === 'plastic' || f === 'rubber' ? '#6f7274' : '#8f9497')), o.chip ?? (f === 'paint' || f === 'ceramic' ? .55 : metal ? .35 : 0), ...lin(o.dustColor ?? '#7d7566'), o.dust ?? .25, ...lin(o.alt ?? o.color ?? '#888888'), 1 / (o.size ?? Math.min(.35, R * .16)), ...(o.fiber ?? [0, 0, 1, 0]), ...(o.hide ? [1 / o.hide[0], o.hide[1], o.hide[2], o.hide[3]] : [0, 0, 0, 0]), h.r * m.sheen, h.g * m.sheen, h.b * m.sheen, m.sheenRoughness, m.clearcoat, m.clearcoatRoughness, metal ? 1 : 0, o.opacity ?? m.opacity, e.r * g, e.g * g, e.b * g, o.camo ? 1 / o.camo : 0, ...lin(o.cap ?? CAPS[f]), o.whole ? 1 : 0]; m.dispose(); return q;
};
/** 一件模型共用的材质：顶点附加量的第三格是材质编号，参数从小表里查，所以整件只画几次。kind 见 pack.ts */
function dress(k: Kit, tab: THREE.DataTexture, kind: string, double: boolean): THREE.MeshPhysicalMaterial {
  const glass = kind === 'g', m = k.mat(glass ? 'glass' : 'steel', { vertex: true, double }), base = m.onBeforeCompile; m.clearcoat = m.sheen = 1; m.sheenColor.set('#ffffff'); m.clippingPlanes = null;
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r); s.uniforms.uTab = { value: tab }; s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec4 aux;varying vec4 vAux;varying vec3 vON;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\n vAux=aux;vON=normal;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', WEAR + '\nvoid main() {')
      .replace('#include <color_fragment>', '#ifdef USE_COLOR_ALPHA\n diffuseColor.rgb=mix(diffuseColor.rgb,uAlt,vAux.w)*vColor.rgb*2.;\n#else\n diffuseColor.rgb=mix(diffuseColor.rgb,uAlt,vAux.w)*vColor*2.;\n#endif')
      .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
if(T9.w>0.){vec3 w=abs(vON),s=step(max(w.yzx,w.zxy),w),c=floor(vObj*T9.w)*(1.-s)+floor(vObj*.8)*s*7.,d=floor(vObj*T9.w*.5)*(1.-s)+floor(vObj*.8)*s*7.;float v=n3(d*.21+3.3)*.72+n3(c*.63+17.)*.28,u=n3(d*.17+41.)*.70+n3(c*.57+5.)*.30;vec3 e=diffuseColor.rgb,g=mix(e,vec3(dot(e,vec3(.33)))*1.35+.10,.72);diffuseColor.rgb=u>.60?g:v>.54?mix(e,uAlt,.92):v<.36?e*.62:e;}`)
      .replace('#include <normal_fragment_maps>', `if(uHide.x>0.){float fd=1.-smoothstep(.10,.34,length(fwidth(vObj))*uHide.x);if(fd>.01){vec3 X=dFdx(vViewPosition),Y=dFdy(vViewPosition),r1=cross(Y,normal),r2=cross(normal,X);float D=dot(X,r1),hs=uHide.y*fd/uHide.x,hx=dFdx(hdH)*hs,hy=dFdy(hdH)*hs;normal=normalize(abs(D)*normal+sign(D)*(hx*r1+hy*r2));}}
#include <normal_fragment_maps>`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
 if(uHide.x>0.){vec3 q=vObj*uHide.x;float fd=1.-smoothstep(.10,.34,length(fwidth(vObj))*uHide.x);if(fd>.01){float g;if(uHide.w<.5){vec3 w=wor(q+(n3(q*.35)-.5)*.6);g=smoothstep(0.,.32,w.y);hdH=g*.55+(1.-w.x)*.35*g;diffuseColor.rgb*=mix(1.,.80+w.z*.42,fd);}else{vec3 u=q*vec3(1.,.62,1.)+(n3(q*.4)-.5)*1.6;float a=abs(n3(u)*2.-1.),b=abs(n3(u*2.3+4.)*2.-1.);g=smoothstep(0.,.30,a)*(.55+.45*smoothstep(0.,.35,b));hdH=g*.6+n3(q*3.1)*.2;}diffuseColor.rgb*=1.-uHide.z*(1.-g)*fd;roughnessFactor=clamp(roughnessFactor+(1.-g)*.25*fd-.04,.04,1.);}}
 if(uFib.w>0.){vec3 f=vObj-uFib.xyz*dot(vObj,uFib.xyz)*.965;f+=(n3(vObj/uFib.w*.02)-.5)*uFib.w*3.;float g=n3(f/uFib.w)*.6+n3(f/uFib.w*3.1)*.4,l=n3(f/uFib.w*.24+9.);diffuseColor.rgb*=.62+g*.5+l*.26;roughnessFactor=clamp(roughnessFactor+(g-.5)*.22,.04,1.);}
 {vec3 q=vObj*uWr.z;float a=n3(q*2.3+11.)*.34+n3(q*9.7)*.33+n3(q*31.)*.2+n3(q*83.)*.13,b=n3(q*.9+5.)*.6+n3(q*3.7+1.)*.4;
 float e=vAux.x*uWr.x*(.62+b*.76),k=e-(1.-a)*.92+.16,chip=smoothstep(.0,.035,k)*step(.001,vAux.x*uWr.x),rim=smoothstep(-.09,.0,k)*(1.-chip)*step(.001,vAux.x*uWr.x);
 float sc=smoothstep(.80,.86,n3(vec3(dot(q,vec3(.8,.1,.6)),dot(q,vec3(-.6,.2,.8))*46.,q.y*40.)))*smoothstep(.55,.75,n3(q*1.3+20.))*min(uWr.x*1.4,1.);
 diffuseColor.rgb*=1.-rim*.42*(1.-uWr.w);diffuseColor.rgb=mix(diffuseColor.rgb,uBare*(.75+a*.5),max(chip,sc*.5)*(1.-uWr.w*.35));metalnessFactor=mix(metalnessFactor,1.,chip);roughnessFactor=mix(roughnessFactor,.30+a*.22,chip);
 float up=smoothstep(.15,.95,normalize(vON).y),du=clamp(uWr.y*(up*.85*(.35+b*.9)+vAux.y*1.5*(.55+a*.8)+smoothstep(.55,.8,b)*.22),0.,.92);diffuseColor.rgb=mix(diffuseColor.rgb,uDust*(.6+a*.5)*(1.-vAux.y*.45),du*.72);roughnessFactor=mix(roughnessFactor,.93,du);metalnessFactor*=1.-du*.85;wrM=max(chip,du);}`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n material.clearcoat*=1.-wrM;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('uniform vec4 uDet;', 'vec4 uDet;').replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'tabs();vec4 diffuseColor=vec4(T0.rgb,T8.w);')
      .replace('#include <clipping_planes_fragment>', 'if(uCut>.5&&keepW<.5&&dot(vWld,uPl.xyz)+uPl.w<0.)discard;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=T0.w;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor=T1.x;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance=T9.rgb;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat=T8.x;material.clearcoatRoughness=min(max(T8.y,.0525)+geometryRoughness,1.);material.sheenColor=T7.rgb;material.sheenRoughness=clamp(T7.w,.0001,1.);');
  };
  m.customProgramCacheKey = () => 'studio-table'; return m;
}
const stencil = (q: Mark) => { const H = 160, c = document.createElement('canvas'), g = c.getContext('2d')!, font = q.font ?? `600 ${H * .8}px Bahnschrift,"Noto Sans SC","Microsoft YaHei",sans-serif`; g.font = font; const w = q.ratio ? H * q.ratio : g.measureText(q.text).width + H * .2; c.height = H; c.width = Math.max(8, Math.ceil(w)); g.font = font; g.textBaseline = 'middle'; g.fillStyle = g.strokeStyle = '#fff'; if (q.draw) q.draw(g, c.width, H); else g.fillText(q.text, H * .1, H * .54); if (q.worn) { g.globalCompositeOperation = 'destination-out'; let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < c.width * q.worn * 1.6; i++) { g.globalAlpha = r() * .8; g.beginPath(); g.arc(r() * c.width, r() * H, r() * r() * 5, 0, 7); g.fill(); } } return { c }; };
/** 喷字画进同一张贴图，合成一块网格，一次画完 */
const letters = (k: Kit, L: Mark[]): THREE.Mesh => {
  const S = L.map(stencil), W = Math.max(...S.map(s => s.c.width)) + 8, H = S.reduce((h, s) => h + s.c.height + 8, 0), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!, pos: number[] = [], nor: number[] = [], uv: number[] = [], glow: number[] = [], idx: number[] = []; let y = 4;
  L.forEach((q, i) => {
    const s = S[i].c, e = s.getContext('2d')!; e.setTransform(1, 0, 0, 1, 0, 0); e.globalCompositeOperation = 'source-in'; e.globalAlpha = 1; e.fillStyle = q.color; e.fillRect(0, 0, s.width, s.height); g.drawImage(s, 4, y);
    const n = new THREE.Vector3(...q.n).normalize(), x = new THREE.Vector3().crossVectors(new THREE.Vector3(...(q.up ?? [0, 1, 0])), n).normalize(), u = new THREE.Vector3().crossVectors(n, x), a = q.h * s.width / s.height / 2, o = pos.length / 3; for (const [X, Y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(...[0, 1, 2].map(j => q.at[j] + x.getComponent(j) * X * a + u.getComponent(j) * Y * q.h / 2)); nor.push(n.x, n.y, n.z); uv.push((4 + (X + 1) / 2 * s.width) / W, 1 - (y + (1 - Y) / 2 * s.height) / H); glow.push(q.glow ?? 0); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); y += s.height + 8;
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = k.mat('paint', { color: '#ffffff', bump: 0, rough: .6 }), base = m.onBeforeCompile; m.map = t; m.transparent = true; m.depthWrite = false; m.clearcoat = 0;
  m.onBeforeCompile = (s, r) => { base.call(m, s, r); s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float glow;varying float vGlow;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\n vGlow=glow;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vGlow;\nvoid main() {').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance=diffuseColor.rgb*vGlow;'); }; m.customProgramCacheKey = () => 'studio-mark';
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 1)); G.setIndex(idx); return new THREE.Mesh(G, m);
};
/** 装配。先建空壳，put 放进几何（先粗版、后成品，可以换），shine 放进舱内受光表。块已经过 pack，材质名是绘制类别 */
export function mount(k: Kit, m: Model, id: string) {
  const G = new THREE.Group(), nodes = new Map<string, THREE.Object3D>([['', G]]), mats = new Map<string, THREE.MeshPhysicalMaterial>(), L = Object.values(m.mats), cut = m.cut, F = m.inner?.fine, lim = F?.near ?? NEAR; let tab: THREE.DataTexture | undefined, glow: Glows = [undefined, undefined], tex: (THREE.Data3DTexture | undefined)[] = [];
  let body: THREE.Mesh[] = [], sync: (() => void)[] = [], seg: { o: THREE.Mesh; c: Chunk }[] = [], inner: THREE.Mesh[] = [], /** 剖开以后不画的 */ shed: THREE.Mesh[] = [], many: { I: THREE.InstancedMesh; keep: number }[] = []; const box = new THREE.Box3(), all = new THREE.Box3(), ghost = new THREE.Object3D(); let rough = true, gone = false;
  const shone = (t: THREE.MeshPhysicalMaterial) => { for (const [i, q] of ['', 'B'].entries()) { const g = glow[i]; if (!g) continue; const u = t.userData.glow; u['tGlow' + q].value = tex[i]; u['uGlo' + q].value.set(...g.lo); u['uGinv' + q].value.set(1 / (g.h[0] * g.n[0]), 1 / (g.h[1] * g.n[1]), 1 / (g.h[2] * g.n[2])); u['uGn' + q].value.set(...g.h, g.k); } return t; };
  const shine = (g: Glows) => { if (gone) return; for (const t of tex) t?.dispose(); glow = g; tex = g.map(q => { if (!q) return; const t = new THREE.Data3DTexture(q.data, ...q.n); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }); for (const t of mats.values()) shone(t); };
  const skin = (c: Chunk) => { let t = mats.get(c.mat); if (!t) mats.set(c.mat, t = shone(dress(k, tab!, c.mat, L.some(q => kind(q) === c.mat && q[1]?.double)))); return t; };
  const geo = (c: Chunk) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(c.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(c.nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(c.col, 4, true)); g.setAttribute('aux', new THREE.BufferAttribute(c.aux, 4, true)); g.setIndex(new THREE.BufferAttribute(c.idx, 1)); return g; };
  const put = (r: Built, last: boolean) => {
    if (gone) return; const old = body; body = []; sync = []; seg = []; inner = []; shed = []; many = []; all.makeEmpty(); rough = !last;
    if (!tab) { let R = 0; for (const c of r.chunks) for (let i = 0; i < c.pos.length; i += 30) R = Math.max(R, Math.abs(c.pos[i]), Math.abs(c.pos[i + 1]), Math.abs(c.pos[i + 2])); tab = new THREE.DataTexture(new Float32Array(L.flatMap(q => row(k, q, R))), COLS, L.length, THREE.RGBAFormat, THREE.FloatType); tab.needsUpdate = true; }
    for (const [n, p] of Object.entries(r.pivots)) { let o = nodes.get(n); if (!o) { nodes.set(n, o = new THREE.Group()); G.add(o); } o.position.set(...p); }
    for (const c of r.chunks) {
      const t = skin(c), g = geo(c); if (!c.also) { const o = new THREE.Mesh(g, t); body.push(o); nodes.get(c.node)!.add(o); if (m.slide?.gone?.includes(c.node)) shed.push(o); if (c.bins) { seg.push({ o, c }); o.frustumCulled = false; } if (c.inner) { inner.push(o); o.visible = false; } continue; }
      // 会被切掉的一侧排在后面，剖开以后不画
      const side = (o: THREE.Object3D) => cut ? cut[0] * o.position.x + cut[1] * o.position.y + cut[2] * o.position.z + cut[3] : 1, N = [c.node, ...c.also].map(n => nodes.get(n)!).sort((a, b) => side(b) - side(a)), I = new THREE.InstancedMesh(g, t, N.length); body.push(I); G.add(I); g.computeBoundingSphere(); many.push({ I, keep: N.filter(o => side(o) > -g.boundingSphere!.radius).length }); if (c.inner) { inner.push(I); I.visible = false; } sync.push(() => { N.forEach((n, i) => { n.updateMatrix(); I.setMatrixAt(i, n.matrix); }); I.instanceMatrix.needsUpdate = true; I.boundingSphere = I.boundingBox = null; });
    }
    for (const f of sync) f(); if (m.marks?.length) { const o = letters(k, m.marks.map((q, i) => ({ ...q, ...r.marks?.[i] }))); body.push(o); G.add(o); } for (const c of r.chunks) if (!c.node) all.union(box.setFromArray(c.pos)); if (m.slide) { all.min.min(box.min.set(...m.slide.open[0])); all.max.max(box.max.set(...m.slide.open[1])); }
    for (const o of old) { o.removeFromParent(); o.geometry.dispose(); (o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).dispose(); const q = o.material as THREE.MeshPhysicalMaterial; if (q.map) { q.map.dispose(); q.dispose(); } }
  };
  // 每帧按镜头范围取要画的几段
  const see = (f: THREE.Frustum, ax: number, a: number, z: number) => { box.copy(all); box.min.setComponent(ax, a); box.max.setComponent(ax, z); return f.intersectsBox(box); };
  const got = new Map<number, { o: THREE.Object3D; tris: number }>(), busy = new Set<number>();
  const near = (f: THREE.Frustum, k2: number, px: number, look: THREE.Vector3) => {
    for (const o of inner) o.visible = k2 > .001; for (const o of shed) o.visible = k2 < 1; for (const q of many) q.I.count = k2 >= 1 ? q.keep : q.I.instanceMatrix.count;
    for (const { o, c } of seg) { const b = c.bins!, n = b.at.length - 1; if (k2 < 1) { o.geometry.setDrawRange(0, Infinity); continue; } let a = n, z = -1; for (let i = 0; i < n; i++) if (see(f, b.ax, b.lo + (i - .5) * b.h, b.lo + (i + 1.5) * b.h)) { a = Math.min(a, i); z = i; } if (z < a) o.geometry.setDrawRange(0, 0); else o.geometry.setDrawRange(b.at[a], b.at[z + 1] - b.at[a]); }
    if (!F || rough) return; const want = new Set<number>(); if (k2 > .6 && px > F.px) { const L: { i: number; d: number; p: number }[] = []; F.tiles.forEach((t, i) => { const p = t.px ?? F.px; if (px <= p) return; box.min.set(...t.lo); box.max.set(...t.hi); if (f.intersectsBox(box)) L.push({ i, p, d: box.distanceToPoint(look) }); }); L.sort((a, b) => +(a.d > 0) - +(b.d > 0) || a.p - b.p || a.d - b.d); /* 镜头正对的几块先载，其余大片的先载，屏幕上才不会有空房间 */ let n = 0; for (const { i } of L.slice(0, lim.tiles)) { const g = got.get(i); if (want.size && g && n + g.tris > lim.tris) break; n += g?.tris ?? 0; want.add(i); if (!g) break; } }
    for (const [i, g] of got) g.o.visible = want.has(i);
    for (const i of want) { if (got.has(i) || busy.size) continue; busy.add(i); void k.jobs.run<Built>('gallery:fine', { id, i }, { priority: 80 }).then(q => { busy.delete(i); if (gone) return; const g = new THREE.Group(); let tris = 0; for (const c of q.chunks) { const o = new THREE.Mesh(geo(c), skin(c)); o.receiveShadow = true; g.add(o); tris += c.idx.length / 3; } if (got.size > 12) { const [j, old] = [...got].find(([, o]) => !o.o.visible) ?? []; if (old) { G.remove(old.o); old.o.traverse(x => (x as THREE.Mesh).geometry?.dispose()); got.delete(j!); } } got.set(i, { o: g, tris }); G.add(g); }, e => { busy.delete(i); console.error('舱室细节', i, e); }); }
  };
  G.userData.drop = () => { gone = true; tab?.dispose(); for (const t of tex) t?.dispose(); }; G.userData.busy = () => busy.size + +rough;
  return { G, put, shine, near, /** 粗版里还没有内部的部件，动作给它一个空的 */ node: (n: string) => nodes.get(n) ?? (rough ? ghost : undefined), /** 可动部件动过以后调用 */ sync: () => { for (const f of sync) f(); } };
}
/** 模型说明 → 展台条目。几何在 Worker 里分步算：本地存过的直接用；没有就先出外形，再换成带细节和内部的成品，舱内灯光最后补上 */
export function exhibit(id: string, m: Model): Exhibit {
  let q: ReturnType<typeof mount> | undefined;
  return { rows: m.rows, parts: m.parts, cut: m.cut, slide: m.slide, float: m.float, under: m.under, view: m.view, top: m.top, lights: m.lights, near: m.cut && ((f, c, px, look) => q?.near(f, c, px, look)), tick: m.tick && ((t, cut = 0) => { if (q) { m.tick!(t, q.node, cut); q.sync(); } }), async build(k) {
    /* few：只占前几个 Worker，连着换展品时总有一个空着的能先出外形 */ const a = q = mount(k, m, id), run = <T>(task: string, priority: number, few = false) => { const o = { priority, few, signal: k.signal }; return k.jobs.run<T>('gallery:' + task, { id }, o); }, glow = !!m.cut && m.glow !== false && !!(m.glow || m.lights), n = glow ? 3 : 2, tell = (i: number) => k.tell?.(i > n ? '' : `${['正在生成外形', '正在补细节和内部', '正在算舱内灯光'][i - 1]}（${i}/${n}）`);
    const lost = (what: string) => (e: unknown) => { if (k.signal?.aborted) return; console.error('图鉴模型', id, what, e); k.tell?.(what + '没有算出来。回到地图再打开一次试试。'); };
    tell(1); const had = await run<Kept>('get', 99), light = () => { tell(3); run<Glows>('glow', 85, true).then(g => { a.shine(g); tell(4); }, lost('舱内灯光')); };
    if (had?.r) { a.put(had.r, true); if (had.g) a.shine(had.g); if (glow && !had.g) light(); else tell(4); return a.G; }
    // 成品和粗版同时算，哪个先好先用哪个；灯光也同时开始，等成品换上再用
    let done = false; const shine = glow ? run<Glows>('glow', 85, true) : undefined, full = run<Built>('make', 90, true).then(r => { done = true; a.put(r, true); k.touch?.(); if (!shine) return tell(4); tell(3); shine.then(g => { a.shine(g); tell(4); }, lost('舱内灯光')); }), rough = run<Built>('draft', 95).then(r => { if (!done) { a.put(r, false); tell(2); } }); shine?.catch(() => {}); full.catch(() => {});
    await Promise.race([full, rough.catch(() => full)]); if (!done) full.catch(lost('细节')); return a.G;
  } };
}
