// 岩壁材质：标准 PBR 材质加三向投影的实拍岩石贴图，颜色按海拔分成一层层的砂岩和泥岩，陡处有竖向水渍，缓处积黄土和碎石。
// 光照、阴影、空气透视由引擎接入。坐标以 1024 米循环，和 rock.ts 里的网格原点一致。
import * as THREE from 'three';
import type { World } from '../../../contracts/world.ts';
import { MAT, lin } from '../../shared/style.ts';
import { cutKey } from '../../engine/lighting.ts';
import type { Vale } from './vale.ts';

export const STEPS = 12;
const v3 = (a: readonly number[], k = 1) => `vec3(${a.map(v => (v * k).toFixed(4)).join(',')})`, mixc = (a: string, b: string, t: number) => { const p = lin(a), q = lin(b); return p.map((v, i) => v + (q[i] - v) * t); };
/** 岩层颜色：砂岩黄、铁锈红、泥岩灰、浅灰白，全部从共享色表混出来 */
const BUFF = mixc(MAT.sand, MAT.soil, .45), RED = mixc(MAT.rust, MAT.soil, .55), MUD = mixc(MAT.soil, MAT.graphite, .45), PALE = mixc(MAT.sand, MAT.soil, .2), LOESS = mixc(MAT.sand, MAT.soil, .35);
const PARS = /* glsl */`
varying vec3 vRP,vRN;varying float vRA;uniform sampler2D uRC,uRN,uRO,uRG;uniform float uFadeR;float rAO,rRough,rDeep,rSunk;vec3 rNv;
float rh(float n){return fract(sin(n*12.9898)*43758.5453);}
float rh2(vec2 p){p=mod(p,256.);vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float rvn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(rh2(i),rh2(i+vec2(1.,0.)),f.x),mix(rh2(i+vec2(0.,1.)),rh2(i+vec2(1.,1.)),f.x),f.y);}
vec3 strat(float h){float i=floor(h),a=rh(i),b=rh(i+71.);vec3 c=a<.34?${v3(BUFF)}:a<.56?${v3(RED)}:a<.72?${v3(MUD)}:a<.86?${v3(PALE)}:${v3(LOESS)};return c*(.72+.5*b);}
`;
const MAIN = /* glsl */`
{
 {float ig=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(uFadeR>0.?ig>=uFadeR:ig<1.+uFadeR)discard;}
 vec3 n=normalize(vRN),p=vRP,w=pow(abs(n),vec3(4.));w/=w.x+w.y+w.z;float px=max(length(dFdx(p)),length(dFdy(p)));
 /* 深渊里的空气照不到太阳，不会泛蓝：越深，叠上去的散射光越少 */ rDeep=.88*smoothstep(.52,.10,vRA*vRA)*(1.-smoothstep(200.,215.,vRP.y));
 /* 再往下只剩黑和一点灰雾，看不见底（447） */ rSunk=1.-smoothstep(-620.,-90.,vRP.y);rDeep=max(rDeep,rSunk);
 // 两种周期叠用，都能整除 1024 米；远处细的一层自动退掉
 const float K1=1./8.,K2=1./51.2;vec2 a=p.zy,b=p.xy,c=p.xz;vec3 t1=vec3(0.),t2=vec3(0.),nn=vec3(0.),o1=vec3(0.);
 vec2 ax=dFdx(a),ay=dFdy(a),bx=dFdx(b),by=dFdy(b),cx=dFdx(c),cy=dFdy(c);float fine=1.-smoothstep(.5,2.5,px);
 if(w.x>.02){t2+=textureGrad(uRC,a*K2,ax*K2,ay*K2).rgb*w.x;if(fine>0.){t1+=textureGrad(uRC,a*K1,ax*K1,ay*K1).rgb*w.x;vec2 q=textureGrad(uRN,a*K1,ax*K1,ay*K1).xy*2.-1.;nn+=vec3(0.,q.y,q.x)*w.x;o1+=textureGrad(uRO,a*K1,ax*K1,ay*K1).rgb*w.x;}vec2 q=textureGrad(uRN,a*K2,ax*K2,ay*K2).xy*2.-1.;nn+=vec3(0.,q.y,q.x)*w.x*.9;}
 if(w.z>.02){t2+=textureGrad(uRC,b*K2,bx*K2,by*K2).rgb*w.z;if(fine>0.){t1+=textureGrad(uRC,b*K1,bx*K1,by*K1).rgb*w.z;vec2 q=textureGrad(uRN,b*K1,bx*K1,by*K1).xy*2.-1.;nn+=vec3(q.x,q.y,0.)*w.z;o1+=textureGrad(uRO,b*K1,bx*K1,by*K1).rgb*w.z;}vec2 q=textureGrad(uRN,b*K2,bx*K2,by*K2).xy*2.-1.;nn+=vec3(q.x,q.y,0.)*w.z*.9;}
 vec3 g1=vec3(0.);if(w.y>.02){g1=textureGrad(uRG,c*.25,cx*.25,cy*.25).rgb;t2+=textureGrad(uRG,c*K1,cx*K1,cy*K1).rgb*w.y;if(fine>0.){t1+=g1*w.y;o1+=vec3(.9,.9,0.)*w.y;}}
 vec3 avg=mix(vec3(.19,.18,.14),vec3(.31,.26,.13),w.y),d1=mix(vec3(1.),t1/avg,fine),d2=t2/avg;d1=mix(vec3(dot(d1,vec3(.333))),d1,.45);d2=mix(vec3(dot(d2,vec3(.333))),d2,.35);
 // 岩层：层面随低频噪声起伏；厚层里再分薄层
 float u=abs(n.x)>abs(n.z)?p.z:p.x,wob=(rvn(p.xz/256.)-.5)*26.+(rvn(p.xz/64.)-.5)*9.+(rvn(p.xz/16.+9.)-.5)*2.2,h=p.y+wob;vec3 big=mix(strat(h/21.),strat(h/37.+50.),.45),thin=strat(h/4.7+300.),lam=strat(h/1.13+900.);
 float f1=1.-smoothstep(1.2,4.,px),f2=1.-smoothstep(.3,1.,px);vec3 mean=${v3(mixc(MAT.sand, MAT.soil, .55))};float lat=rvn(vec2(u/140.,p.y/48.));vec3 col=mix(mean,big,.42+.36*lat);col=mix(col,thin,.34*f1);col=mix(col,lam,.16*f2);
 // 塬顶几十米是黄土：没有层理，颜色均匀，被雨水冲出一道道竖沟
 float lo=smoothstep(674.,694.,p.y+wob*.4)*smoothstep(300.,400.,p.y);col=mix(col,${v3(LOESS)}*(.86+.22*rvn(vec2(u/9.,p.y/120.))),lo*.9);
 // 软层凹进去的缝更暗
 // 层厚有大有小，缝断断续续；朝上的坡面上没有缝
 float hs=h/6.1+1.35*rvn(vec2(h/19.,7.3))+.5*rvn(vec2(h/7.3,2.1)),sb=floor(hs),sg=smoothstep(.45,.85,rvn(vec2(u/46.+sb*17.3,sb*3.7)))*smoothstep(.2,.7,rvn(vec2(sb*5.1,1.7)));float seam=smoothstep(.13,.0,abs(fract(hs)-.06))*sg*f1*(1.-lo)*(1.-smoothstep(.18,.5,n.y));col*=1.-.36*seam;
 // 竖向水渍和盐碱痕
 float st=rvn(vec2(u/3.2,p.y/64.))*.6+rvn(vec2(u/1.1+40.,p.y/32.))*.4,sk=smoothstep(.58,.86,st)*(1.-w.y)*(1.-smoothstep(1.,5.,px));col=mix(col,col*vec3(.42,.40,.40),sk*.6);
 float sl=smoothstep(.86,.97,rvn(vec2(u/5.+90.,p.y/42.)))*(1.-w.y);col=mix(col,${v3(lin(MAT.concrete))},sl*.22);
 // 缓坡：黄土和碎石盖住岩层
 float so=smoothstep(.42,.80,n.y+(rvn(p.xz/7.)-.5)*.25);col=mix(col,${v3(LOESS)}*(.75+.4*rvn(p.xz/23.)),so*.86);
 col*=mix(vec3(1.),d1,.85)*mix(vec3(1.),d2,.55);col*=.86+.28*rvn(vec2(u/90.,p.y/70.));
 diffuseColor.rgb=clamp(col,0.,.85);float cav=mix(1.,o1.r,fine);rAO=vRA*vRA*mix(1.,cav,.75)*(1.-.35*seam);/* 悬挑的底面和裂缝里有对岸和地面反上来的光，白天不会死黑；深渊里不算 */ rAO=max(rAO,.46*smoothstep(150.,215.,vRP.y));rRough=clamp(mix(.92,o1.g,fine*.6),.6,1.);
 vec3 N=normalize(n+nn*mix(.55,.85,fine)*(1.-.4*so));N.y=mix(N.y,max(N.y,.12),smoothstep(150.,215.,vRP.y));N=normalize(N);rNv=normalize((viewMatrix*vec4(uRE*N.x+uRU*N.y+uRS*N.z,0.)).xyz);
}
`;
export class CliffMaterial {
  private set: THREE.MeshStandardMaterial[] = []; private U: Record<string, THREE.IUniform>; ready = false; private begun = false;
  /** like：和另一套共用贴图和朝向（剖面里的岩层不能被剖面盒挖掉，要单独一套材质） */
  constructor(private w: World, like?: CliffMaterial, private vale?: Vale) {
    if (like) { this.U = like.U; this.vale = like.vale; this.ready = this.begun = true; this.set[STEPS * 2] = this.make(); return; }
    this.U = { uRC: { value: null }, uRN: { value: null }, uRO: { value: null }, uRG: { value: null }, uRE: { value: new THREE.Vector3(1, 0, 0) }, uRU: { value: new THREE.Vector3(0, 1, 0) }, uRS: { value: new THREE.Vector3(0, 0, 1) } };
    for (let i = 0; i <= STEPS * 2; i++) this.set.push(this.make(i === STEPS * 2 ? undefined : (i % STEPS + 1) / (STEPS + 1) * (i < STEPS ? 1 : -1)));
  }
  private make(fade?: number) {
    const m = new THREE.MeshStandardMaterial({ metalness: 0 }), U = this.U, f = { value: fade ?? 1 }; m.onBeforeCompile = s => { Object.assign(s.uniforms, U, { uFadeR: f });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aRN;varying vec3 vRP,vRN;varying float vRA;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRP=position;vRN=aRN.xyz;vRA=aRN.w;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRE,uRU,uRS;\n' + PARS).replace('#include <color_fragment>', MAIN).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rRough;').replace('#include <normal_fragment_maps>', 'normal=rNv;').replace('outgoingLight=e_air(outgoingLight,eRel);', '{vec3 a0=e_air(vec3(0.),eRel);outgoingLight=max(e_air(outgoingLight*(1.-rSunk),eRel)-a0*rDeep,vec3(0.))+a0*rSunk*.02;}').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=rAO;reflectedLight.indirectSpecular*=rAO*rAO;'); this.vale?.patch(s); };
    if (fade === undefined) m.userData.solid = true; else m.userData.fade = fade; m.customProgramCacheKey = () => 'riftcliff' + (this.vale?.key ?? '') + cutKey(m); return m;
  }
  /** 镜头靠近才读贴图、编译。basis 是当地的东、上、南 */
  near(basis: ArrayLike<number>) {
    const U = this.U; (U.uRE.value as THREE.Vector3).set(basis[0], basis[1], basis[2]); (U.uRU.value as THREE.Vector3).set(basis[3], basis[4], basis[5]); (U.uRS.value as THREE.Vector3).set(basis[6], basis[7], basis[8]); if (this.begun) return; this.begun = true; const c = this.w.tex('cliff'), g = this.w.tex('gravel'); U.uRC.value = c.map; U.uRN.value = c.normalMap; U.uRO.value = c.ormMap; U.uRG.value = g.map; void this.warm();
  }
  private async warm() { const { renderer, scene } = this.w, e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); e.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3)); e.setAttribute('aRN', new THREE.BufferAttribute(new Float32Array(12), 4)); const g = new THREE.Group(); g.add(new THREE.Mesh(e, this.get(1))); const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); const done = renderer.compileAsync(g, new THREE.PerspectiveCamera(), scene); renderer.setRenderTarget(old); try { await done; } catch (e) { console.error('岩壁着色器', e); } this.ready = true; e.dispose(); rt.dispose(); }
  get(f: number): THREE.Material { if (f >= 1) return this.set[STEPS * 2]; const k = Math.max(0, Math.min(STEPS - 1, Math.round(Math.abs(f) * (STEPS + 1)) - 1)); return this.set[f < 0 ? STEPS + k : k]; }
  dispose() { for (const m of this.set) m?.dispose(); }
}
