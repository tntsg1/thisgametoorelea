// 光照：阳光、月光、天光、阴影、遮蔽、空气透视、剖面挖空。地面、水面和场景里的所有材质共用这一段。
// 自己写着色器的模块：把 LU 合并进 uniforms，片元里 #include <lighting>，就能用 shade() 和 air()。
import * as THREE from 'three';
import { ATM, AUM } from './atmosphere.ts';
import { SHADOW_GLSL, SU } from './shadows.ts';
import { DIVE_GLSL, DU } from './dive.ts';
import { COMMON, U } from './shared.ts';
export const EU = {
  /** 1 / 渲染分辨率 */ uVp: { value: new THREE.Vector2(1, 1) }, uFrame: { value: 0 }, /** 阴影属于月亮时为 1 */ uKeyMoon: { value: 0 }, /** 没有日月时的星光 */ uStar: { value: new THREE.Vector3(.0011, .0013, .0019) },
  tAO: { value: null as THREE.Texture | null }, /** 上一帧的成品画面（没有乘曝光），水面倒影从里面取 */ tPrev: { value: null as THREE.Texture | null }, uAoM: { value: new THREE.Matrix4() }, uAoOn: { value: 0 }, /** 1 = 正在画阴影图 */ uPass: { value: 0 },
  /** 剖面盒：把相对镜头的位置换到盒子坐标（内部为 ±1） */ uCutM: { value: new THREE.Matrix4() }, uCutOn: { value: 0 }, /** 盒子半边长（米），w：地面在盒子坐标里的高度 */ uCutS: { value: new THREE.Vector4(1, 1, 1, 1) }, /** 盒子以外再挖一个竖直的圆洞：[中心 x, 中心 z, 半径, 顶]，都从盒子中心量起（米）；半径 0 就是没有 */ uBore: { value: new THREE.Vector4(0, 0, 0, 0) }, /** 墙体切面的颜色：0 砖红，1 深蓝（理想城） */ uCutT: { value: 0 }, /** 城市的切面：xyz 朝镜头的方向，w 离镜头的位置；uSeeU 是上方向和切到多低 */ uSee: { value: new THREE.Vector4(0, 0, 0, 1e9) }, uSeeU: { value: new THREE.Vector4(0, 1, 0, 0) }, /** 切面中心沿横向离镜头多远：画柱网用 */ uSeeT: { value: 0 },
};
/** 云影：随镜头移动的小图，以及阴天时天光变灰的程度。数值由 clouds.ts 每帧写入 */
export const CSU = { tCSh: { value: null as THREE.Texture | null }, uCShE: { value: new THREE.Vector3() }, uCShN: { value: new THREE.Vector3() }, /** xy 偏移，z 是否启用 */ uCShO: { value: new THREE.Vector4() }, uCOv: { value: 0 }, /** 白色楼群的反光：城中心相对镜头的位置，w 是半径，0 是没有 */ uBnc: { value: new THREE.Vector4() }, /** 满城灯火在夜里照回楼面上的一点光，只在上面那个圆里，0 是没有 */ uAmb: { value: new THREE.Vector3() } };
/** 灯光照明贴图（lampmap.ts 写入），从左到右三列：近处每边 LAMP_NEAR 米，远处每边 LAMP_FAR 米，更远每边 LAMP_WIDE 米。前两列的灯来自已加载的区块，会被楼挡住；第三列用聚落的全部灯，不算遮挡 */
export const LAMP_NEAR = 128, LAMP_FAR = 1150, LAMP_WIDE = 6000, /** 第三列一格近 12 米，灯下的尖峰要摊开，否则取样位置一动就闪 */ LAMP_S2 = 120;
export const LMU = { tLmp: { value: null as THREE.Texture | null }, /** 世界方向 → 贴图坐标系（东、南、上） */ uLmpM: { value: new THREE.Matrix3() }, uLmpO: { value: new THREE.Vector3() }, /** 夜晚程度，0 为不算 */ uLmp: { value: 0 }, /** 第三列自己的坐标系和夜晚程度 */ uLwM: { value: new THREE.Matrix3() }, uLwO: { value: new THREE.Vector3() }, uLw: { value: 0 } };
/** 第三列管多少：1.4 公里接手，4.5 到 7 公里交给光点。光点的着色器也用它，两边相加不变 */
export const LAMP_W = /* glsl */`uniform mat3 uLwM;uniform vec3 uLwO;uniform float uLw;
float lampW(vec3 rel,float D){if(uLw<=0.)return 0.;vec2 g=abs((uLwM*rel+uLwO).xy);return smoothstep(450.,1400.,D)*(1.-smoothstep(4500.,7000.,D))*smoothstep(${LAMP_WIDE}.,${LAMP_WIDE}.*.86,max(g.x,g.y));}`;
export const CUT_GLSL = /* glsl */`
uniform mat4 uCutM;uniform float uCutOn;uniform vec4 uCutS,uBore;uniform float uCutT;uniform vec4 uSee,uSeeU;uniform float uSeeT;
/* 离切口多远（米），切口里面为负。函数要另起一行，前缀替换按行首认名字 */
float cutDist(vec3 rel){vec3 p=(uCutM*vec4(rel,1.)).xyz,q=(abs(p)-1.)*uCutS.xyz;float d=max(q.x,max(q.y,q.z));if(uBore.z>0.)d=min(d,max(length(p.xz*uCutS.xz-uBore.xy)-uBore.z,p.y*uCutS.y-uBore.w));return d;}
bool seeAway(vec3 rel){return dot(rel,uSee.xyz)>uSee.w&&dot(rel,uSeeU.xyz)>uSeeU.w;}
/* 城市切面上的一点：把看到的内墙挪回切面，画成楼板、柱子和一间间房。rgb 是反照率，w 是夜里亮灯的程度 */
vec4 poche(vec3 rel){vec3 p=rel*(uSee.w/min(-1e-3,dot(rel,uSee.xyz)));vec2 g=vec2(dot(p,cross(uSeeU.xyz,uSee.xyz))-uSeeT,dot(p,uSeeU.xyz)-uSeeU.w)/vec2(9.6,4.8),w=max(fwidth(g),vec2(1e-4)),c=floor(g),e=.5-abs(fract(g)-.5);
 float h=fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453),far=smoothstep(.25,.9,max(w.x,w.y)),fl=clamp((.055-e.y)/w.y+.5,0.,1.),co=clamp((.022-e.x)/w.x+.5,0.,1.),l=mix(max(fl,co*.8),.13,far);
 return vec4(mix(vec3(.05,.1,.19)*mix(.7+.6*h,1.,far),vec3(.52,.62,.74),l),mix(step(.72,h)*(1.-l),.24,far));}
bool cutAway(vec3 rel){return uCutOn>.5&&cutDist(rel)<0.;}
`;
const BODY = ATM + SHADOW_GLSL + CUT_GLSL + DIVE_GLSL + /* glsl */`
uniform vec2 uVp;uniform float uFrame,uKeyMoon,uAoOn,uPass;uniform vec3 uStar;uniform highp sampler2D tAO;uniform mat4 uAoM;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
/* 每帧按黄金分割步进。不要写成 ign(像素+帧号*5.588)：那样每个像素只轮换五个值，时间上平均不掉，会留下斜线网纹 */
float jitN(){return fract(ign(gl_FragCoord.xy)+uFrame*.61803399);}
struct Sky{vec3 sun,moon,sky;float r,mu,mm;};
uniform sampler2D tCSh;uniform vec3 uCShE,uCShN;uniform vec4 uCShO,uBnc;uniform vec3 uAmb;uniform float uCOv;
/** 云挡住主光后剩下的比例 */
float cloudSh(vec3 rel){if(uCShO.z<.5)return 1.;vec2 u=vec2(dot(rel,uCShE),dot(rel,uCShN))+uCShO.xy;if(min(u.x,u.y)<0.||max(u.x,u.y)>1.)return 1.;/* 40–64 公里外换成球壳云，它自带影子；这张图是按近处的体积云画的，也要同步淡出 */return mix(textureLod(tCSh,u,0.).r,1.,smoothstep(40e3,64e3,length(rel)));}
/** 某处的阳光、月光（垂直受光面）和水平面天光 */
Sky skyAt0(vec3 rel,vec3 up){Sky s;s.r=length((rel+uCam)*1e-3);s.mu=dot(up,uSun);s.sun=uSunE*sunTr(s.r,s.mu);s.sky=uSunE*skyIrrH(s.r,s.mu)+uStar;s.moon=vec3(0);s.mm=0.;if(uMoonE.g>0.&&s.mu<.12){s.mm=dot(up,uMoon);s.moon=uMoonE*sunTr(s.r,s.mm);s.sky+=uMoonE*skyIrrH(s.r,s.mm);}s.sky=mix(vec3(lum(s.sky)),s.sky,.46)*1.4;return s;}
/** 水下：阳光从海面往下越来越弱、越来越散，几十米以下只剩从上面来的一片蓝光，没有清楚的影子 */
void seaSky(inout Sky s,vec3 rel){float y=max(0.,seaD(rel)),q=exp(-y/26.);vec3 k=exp(-SEA_K*y);s.sky=(s.sky*.93+(s.sun*max(0.,s.mu)+s.moon*max(0.,s.mm))*.95*(1.-q))*k;s.sun*=.95*q*k;s.moon*=.95*q*k;}
/** 同上，但计入云影；阴天时天光变灰，云底散下来的光补偿一部分 */
Sky skyAt(vec3 rel,vec3 up){Sky s=skyAt0(rel,up);/* 四周是白色高楼时，阳光在楼面之间来回反射，阴影里不只有蓝天光 */if(uBnc.w>0.){float b=1.-smoothstep(.86,1.,length(rel-uBnc.xyz)/uBnc.w);s.sky=mix(s.sky,vec3(lum(s.sky)),.37*b)+s.sun*max(0.,s.mu)*.085*b+uAmb*(b*(1.-smoothstep(-.09,.05,s.mu)));}float k=cloudSh(rel);s.sky=mix(s.sky,vec3(lum(s.sky)*.62+lum(s.sun)*max(0.,s.mu)*.17),uCOv);s.sun*=k;s.moon*=k;if(uDive.x>.5)seaSky(s,rel);return s;}
/** 朝向 N 的面收到的天光，下半球换成地面反光 */
vec3 skyDif(vec3 N,vec3 up,Sky s,vec3 near){vec3 gb=(s.sun*max(0.,s.mu)+s.moon*max(0.,s.mm)+s.sky)*mix(vec3(.15,.14,.12),near,.7);return mix(gb,s.sky,dot(N,up)*.5+.5);}
vec3 skySpec(vec3 R,vec3 up,Sky s,float rgh){vec3 d=s.sky*.3183;if(uDive.x>.5)return d*(.12+.88*smoothstep(-.3,.9,dot(R,up)));if(uSpace>=1.||rgh>.6)return d;R=normalize(R+up*max(0.,.015-dot(R,up)));/* 阴雨天头顶全是云，金属和玻璃里映出来的也是云，不是云上面的蓝天 */return mix(skyRad(R),d*mix(1.,mix(.55,1.25,dot(R,up)*.5+.5),uCOv),max(max(uSpace,uCOv*.96),smoothstep(.15,.6,rgh)));}
/** 屏幕空间遮蔽，取自上一帧并按镜头位移对齐 */
float pitV(vec3 rel){if(uCutOn<.5)return 1.;vec3 q=(uCutM*vec4(rel,1.)).xyz;if(max(abs(q.x),abs(q.z))>1.01||q.y>uCutS.w)return 1.;float d=(uCutS.w-q.y)*uCutS.y,w=min(uCutS.x,uCutS.z)*1.6;return max(.12,1.-d/sqrt(d*d+w*w));}
/** 夜里坑内的弱补光，避免坑壁全黑看不出结构；白天和坑外为 0 */
vec3 pitL(vec3 rel,vec3 up){if(uCutOn<.5)return vec3(0);return vec3(1.,.92,.82)*.018*(1.-smoothstep(-.12,.02,dot(up,uSun)))*smoothstep(1.,.7,pitV(rel));}
float aoS(vec3 rel){float pv=pitV(rel);if(uAoOn<.5)return pv;vec4 c=uAoM*vec4(rel,1.);if(c.w<=0.)return pv;vec2 u=c.xy/c.w*.5+.5;if(min(u.x,u.y)<0.||max(u.x,u.y)>1.)return pv;vec2 a=textureLod(tAO,u,0.).rg;return pv*mix(1.,a.x,1.-smoothstep(.03,.12,abs(a.y-log2(c.w))));}
vec3 geoN(vec3 rel){vec3 n=normalize(cross(dFdx(rel),dFdy(rel)));return dot(n,rel)>0.?-n:n;}
uniform highp sampler2D tLmp;uniform mat3 uLmpM;uniform vec3 uLmpO;uniform float uLmp;
${LAMP_W}
/** 照明贴图里一点的照度。u 是所在列内的位置（±1），i 第几列，s2 画灯时用的软化半径的平方 */
vec3 lampS(vec2 u,float i,float z,vec3 n,float s2){u=vec2((u.x*.5+.5+i)/3.,u.y*.25+.25);vec4 b=textureLod(tLmp,u+vec2(0.,.5),0.);if(b.w<1e-4)return vec3(0);vec4 a=textureLod(tLmp,u,0.);
 /* 同一处有几盏灯时，方位互相抵消的那部分当作散开的光 */ vec3 L=vec3(b.xy/b.w,a.w/b.w-z);float r2=b.z/b.w,d2=max(r2+L.z*L.z,1.2),k=clamp(dot(L,L)/d2,0.,1.),nl=max(0.,dot(n,L)/sqrt(dot(L,L)+.02));
 vec3 E=a.rgb*(r2+s2)/d2*(nl*k+(1.-k)*(.3+.2*n.z))*mix(.16,1.,smoothstep(-5.,.4,L.z))+a.rgb*.05*(.7-.5*n.z)*exp(-abs(L.z)/60.);/* 最后一项是附近墙面反弹的散光，离灯的高度越远越弱：不然几百米高的楼身整面都带着街上的灯色 */
 /* 几盏灯叠在一起时逐渐压平，不会顶成一片白 */return E/(1.+dot(E,vec3(.3,.6,.1))/.26);}
/** 灯照到这里的照度。七公里外交给 nightlights.ts 的光点 */
vec3 lampE0(vec3 rel,vec3 N,vec3 up){if(uLmp<=0.&&uLw<=0.)return vec3(0);float D=length(rel);if(D>7000.)return vec3(0);vec3 E=vec3(0);
 if(uLmp>0.&&D<1400.){vec3 q=uLmpM*rel+uLmpO,n=uLmpM*N;vec2 g=q.xy+n.xy*.55;float m=max(abs(g.x),abs(g.y));if(m<${LAMP_FAR}.){bool nr=m<${LAMP_NEAR}.-1.-9.*jitN();E=lampS(g/(nr?${LAMP_NEAR}.:${LAMP_FAR}.),nr?0.:1.,q.z,n,36.)*uLmp*(1.-smoothstep(450.,1400.,D))*smoothstep(${LAMP_FAR}.,${LAMP_FAR}.*.86,m);}}
 float w=lampW(rel,D);if(w>.002){vec3 q=uLwM*rel+uLwO,n=uLwM*N;E+=lampS((q.xy+n.xy*4.)/${LAMP_WIDE}.,2.,q.z,n,${LAMP_S2}.)*uLw*w;}return E*pitV(rel);}
vec3 lampE(vec3 rel,vec3 N,vec3 up){if(uDive.x>.5&&uSeaN>0)return seaLit(rel,N)+lampE0(rel,N,up);return lampE0(rel,N,up);}
/** 路灯的光谱很窄，物体在灯下的颜色分不清楚：草是褐色的，不是黄绿色 */
vec3 lampA(vec3 a){return mix(a,vec3(dot(a,vec3(.3,.6,.1))),uDive.x>.5?.1:.6);}
float D_ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(PI*d*d);}
float specG(vec3 N,vec3 V,vec3 L,float nl,float a,float f0){vec3 H=normalize(V+L);float nv=max(.05,dot(N,V)),nh=max(0.,dot(N,H)),vh=max(0.,dot(V,H)),k=a*.5;return D_ggx(nh,a)*(f0+(1.-f0)*pow(1.-vh,5.))/(4.*mix(nl,1.,k)*mix(nv,1.,k)+1e-4);}
/** 主光可见度 */
float keySh(vec3 rel,float nl){return nl<=0.?0.:shadow(rel,geoN(rel),nl,jitN());}
/** 不透明表面的完整受光。alb 反照率，N 法线，up 当地天顶，V 指向镜头 */
vec3 shade(vec3 alb,vec3 N,vec3 up,vec3 V,float rgh,float f0,float ao,vec3 rel){
 Sky s=skyAt(rel,up);float ns=max(0.,dot(N,uSun)),a=rgh*rgh;ao*=aoS(rel);vec3 E=s.sun*ns;if(uKeyMoon<.5&&E.g>0.)E*=keySh(rel,ns);
 vec3 c=alb/PI*(E+skyDif(N,up,s,alb)*ao+pitL(rel,up)*(.7+.3*dot(N,up)))+lampA(alb)/PI*lampE(rel,N,up)*ao+E*specG(N,V,uSun,ns,a,f0);
 if(s.moon.g>0.){float nm=max(0.,dot(N,uMoon));vec3 M=s.moon*nm;if(uKeyMoon>.5)M*=keySh(rel,nm);c+=M*(alb/PI+specG(N,V,uMoon,nm,a,f0));}
 float g1=1.-rgh,fr=f0+(max(g1*g1,f0)-f0)*pow(1.-max(0.,dot(N,V)),5.);return c+skySpec(reflect(-V,N),up,s,rgh)*fr*ao*(1.-.6*rgh);}
/** 海面下的总照度，和水里太阳的方向 */
vec3 seaE(out vec3 Lw){Sky s=skyAt0(vec3(0),uCU);Lw=-refract(-uSun,uCU,.75);if(s.mu<=0.)Lw=uCU;return s.sun*max(0.,s.mu)*(1.-.8*uCOv)+s.moon*max(0.,s.mm)+s.sky;}
/** 水里的空气透视：越远越蓝越暗。看到海面以上的东西时只算到海面为止 */
vec3 airW(vec3 c,vec3 rel){float D=max(1e-3,length(rel)),y=seaD(rel),s=y<0.?D*uDive.y/(uDive.y-y):D;vec3 d=rel/D,Lw,E=seaE(Lw);return c*exp(-SEA_C*s)+seaL(d,uDive.y,s,(max(0.,y)-uDive.y)/s,E,Lw);}
/** 空气透视：远处叠上散射光。每个不透明片元最后调用一次 */
vec3 air(vec3 c,vec3 rel){if(uDive.x>.5)return airW(c,rel);vec3 T,L=airTo(rel,gl_FragCoord.xy*uVp,jitN(),T);return c*T+L;}
vec3 airT(vec3 rel){if(uDive.x>.5)return exp(-SEA_C*length(rel));vec3 T;airTo(rel,gl_FragCoord.xy*uVp,jitN(),T);return T;}
/** 当地夜晚程度 0–1，黄昏开始亮灯。深水里白天也算 */
float nightF(vec3 up){return max(uDive.z,1.-smoothstep(-.09,.05,dot(up,uSun)));}
`;
(THREE.ShaderChunk as any).lighting = BODY; (THREE.ShaderChunk as any).cut = CUT_GLSL;
/** 合并进自写着色器的 uniforms */
export const LU: Record<string, THREE.IUniform> = { ...U, ...AUM, ...SU, ...EU, ...CSU, ...LMU, ...DU };

// ── 让 Three.js 自带的材质自动接入同一套光照。函数名加前缀，避免和场景里自己注入的函数重名
const names = [...new Set([...(COMMON + BODY).matchAll(/(?:^|[;}\n])\s*(?:vec[234]|float|bool|void|Sky)\s+(\w+)\s*\(/g)].map(m => m[1])), 'Sky', 'RG', 'RT'].filter(n => n !== 'main'), rx = new RegExp(`\\b(${names.join('|')})\\b`, 'g');
const INJ = (COMMON + BODY).replace(rx, 'e_$1');
const LIT = /* glsl */`
{ vec3 eUp=normalize(eRel+uCam),eN=normalize(normal*mat3(viewMatrix)),eV=-normalize(eRel);e_Sky es=e_skyAt(eRel,eUp);float eNs=dot(eN,uSun),eAo=e_aoS(eRel);
#ifdef DOUBLE_SIDED
 float eTw=1.;
#endif
 directLight.visible=true;directLight.direction=normalize((viewMatrix*vec4(uSun,0.)).xyz);directLight.color=es.sun;if(uKeyMoon<.5&&es.sun.g>0.)directLight.color*=e_keySh(eRel,eNs);
 RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
 if(es.moon.g>0.){float eNm=dot(eN,uMoon);directLight.direction=normalize((viewMatrix*vec4(uMoon,0.)).xyz);directLight.color=es.moon;if(uKeyMoon>.5)directLight.color*=e_keySh(eRel,eNm);RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);}
 irradiance+=e_skyDif(eN,eUp,es,vec3(.16,.15,.13))*eAo+e_pitL(eRel,eUp)*(.7+.3*dot(eN,eUp))+e_lampE(eRel,eN,eUp)*eAo;
#if defined(RE_IndirectSpecular)&&defined(STANDARD)
 radiance+=e_skySpec(reflect(-eV,eN),eUp,es,material.roughness)*eAo;
#endif
}
`;
function inject(this: THREE.Material, s: THREE.WebGLProgramParametersWithUniforms) {
  if (s.fragmentShader.includes('varying highp vec3 eRel;')) return; // 场景把取出来的钩子又包了一层：里面那层已经加过
  const m = this as any, lit = m.isMeshStandardMaterial || m.isMeshPhongMaterial || m.isMeshLambertMaterial, depth = m.isMeshDepthMaterial || m.isMeshDistanceMaterial, ud = m.userData; Object.assign(s.uniforms, LU);
  s.vertexShader = s.vertexShader.replace('void main() {', 'varying highp vec3 eRel;\nvoid main() {').replace(/#include <project_vertex>/, '#include <project_vertex>\n eRel=(mvPosition.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);');
  // 剖面打开时背面也画、填剖面色。很多薄顶、棚布是同一组坐标正反各画一遍，两面一样远就会闪出剖面的蓝色：背对镜头的面在深度上让开 6 厘米
  if (lit && ud.cutFill && s.vertexShader.includes('#include <defaultnormal_vertex>')) s.vertexShader = s.vertexShader.replace(' eRel=(', ' if(dot(transformedNormal,mvPosition.xyz)>0.)gl_Position.z*=1.-.06/max(gl_Position.w,.2);\n eRel=(');
  if (!s.vertexShader.includes('eRel=')) s.vertexShader = s.vertexShader.replace(/(vec4 mvPosition[^;]*;)/, '$1\n eRel=(mvPosition.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);');
  const head = depth ? 'varying highp vec3 eRel;\n' + CUT_GLSL.replace(/cutAway|seeAway|poche/g, 'e_$&') : 'varying highp vec3 eRel;\n' + INJ;
  let f = s.fragmentShader.replace('void main() {', head + '\nvoid main() {'); if (ud.cutOn && !ud.noCut) f = f.replace('#include <clipping_planes_fragment>', 'if(e_cutAway(eRel)||e_seeAway(eRel))discard;\n#include <clipping_planes_fragment>');
  if (!depth) {
    if (m.alphaTest > 0 || m.alphaHash || m.allowOverride === false) f = f.replace(/#include <alphahash_fragment>/, '#include <alphahash_fragment>\n if(uPass>.5){gl_FragColor=vec4(0.);return;}');
    if (lit) f = f.replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\n' + LIT);
    if (ud.night) f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance*=e_nightF(normalize(eRel+uCam));'); if (ud.night && !lit) f = f.replace('#include <opaque_fragment>', 'outgoingLight*=e_nightF(normalize(eRel+uCam));\n#include <opaque_fragment>');
    if (ud.cutFill) f = f.replace('#include <opaque_fragment>', 'if(uCutOn>.5&&!gl_FrontFacing&&(e_cutDist(eRel)<70.||dot(eRel,uSee.xyz)>uSee.w-160.)){vec3 eU=normalize(eRel+uCam);e_Sky eS=e_skyAt(eRel,eU);float eH=step(.5,fract(dot(eRel+uCam-floor((eRel+uCam)/64.)*64.,vec3(1.1,1.3,.9))*1.2));bool eC=uCutT>-.5&&dot(eRel,uSee.xyz)>uSee.w-160.&&dot(eRel,uSeeU.xyz)>uSeeU.w;vec4 eP=eC?e_poche(eRel):vec4(uCutT<-.5?vec3(.26,.27,.275)*(.8+.2*eH):uCutT>.5?vec3(.05,.1,.19):mix(vec3(.17,.085,.06),vec3(.23,.12,.085),eH),0.);outgoingLight=eP.rgb*(eS.sun*max(0.,eS.mu)*.45+eS.sky)*.3183+vec3(.8,.9,1.)*eP.w*.05*e_nightF(eU);}\n#include <opaque_fragment>');
    if (m.fog !== false) f = f.replace('#include <opaque_fragment>', (m.blending === THREE.AdditiveBlending ? 'outgoingLight*=e_airT(eRel);' : 'outgoingLight=e_air(outgoingLight,eRel);') + '\n#include <opaque_fragment>');
  }
  s.fragmentShader = f;
}
const hooks = new WeakMap<THREE.Material, { user?: Function; fn: Function; key: string }>();
Object.defineProperty(THREE.Material.prototype, 'onBeforeCompile', {
  configurable: true, get(this: THREE.Material) {
    const m = this as any; if (/* 图鉴展台用自己的摄影棚灯光 */ m.userData?.studio) return hooks.get(this)?.user ?? noop; if (m.isShaderMaterial || m.isRawShaderMaterial || m.isShadowMaterial) return hooks.get(this)?.user ?? noop; const h = hooks.get(this), key = `${m.userData?.night ? 1 : 0}${m.userData?.noCut ? 1 : 0}${m.userData?.cutFill ? 1 : 0}${m.userData?.cutOn ? 1 : 0}${m.fog === false ? 1 : 0}${m.blending === THREE.AdditiveBlending ? 1 : 0}${m.alphaTest > 0 || m.alphaHash || m.allowOverride === false ? 1 : 0}`; if (h && h.key === key) return h.fn;
    const user = h?.user, fn = function (this: THREE.Material, s: any, r: any) { inject.call(m, s); user?.call(m, s, r); }; fn.toString = () => 'earth' + key + (user ? user.toString() : ''); hooks.set(this, { user, fn, key }); return fn;
  }, set(this: THREE.Material, user: Function) { hooks.set(this, { user, fn: noop, key: '-' }); },
});
function noop() {}
/** 自己写 customProgramCacheKey 的材质必须把它接在后面，否则挖开剖面时仍沿用没有挖空的旧着色器，坑口上会飘着没剪掉的东西 */
/** 给材质打上或去掉“要挖空”的标记。单面的不透明材质同时改成双面，断口露出的背面填剖面色 */
export function cutMark(m: THREE.Material, on: boolean): void {
  const u = m.userData; if (!on) { delete u.cutOn; if (u.cutFill) { delete u.cutFill; m.side = THREE.FrontSide; } return; }
  u.cutOn = true; if (m.side === THREE.FrontSide && !m.transparent) { m.side = THREE.DoubleSide; u.cutFill = true; }
}
export const cutKey = (m: THREE.Material) => { const u = m.userData; return (u.noCut ? 'n' : '') + (u.cutOn ? 'c' : '') + (u.cutFill ? 'f' : ''); };
/** 场景自己改了顶点的材质要用原着色器画阴影，不能换成统一的深度材质 */
export const customised = (m: THREE.Material) => !!hooks.get(m)?.user || (m as any).isShaderMaterial;
