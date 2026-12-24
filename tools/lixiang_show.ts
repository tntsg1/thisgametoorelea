// 理事会大厦银幕上按章节放的画面。用图鉴里自己的模型搭景、打光，在无头浏览器里画出来；由 lixiang_show.mjs 打包、截图、压成 webp。
import * as THREE from 'three';
import { EXHIBITS } from '../src/gallery/models/index.ts';
import { tasks } from '../src/gallery/models/tasks.ts';
import { material } from '../src/gallery/stage.ts';
import type { Exhibit, Kit } from '../src/gallery/types.ts';

const W = 1024, H = 2048, cv = document.createElement('canvas'); cv.width = W; cv.height = H; document.body.append(cv);
const r = new THREE.WebGLRenderer({ canvas: cv, preserveDrawingBuffer: true, antialias: true }); r.setSize(W, H, false); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.localClippingEnabled = true;
const NOISE = /* glsl */`float h2(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4375.5);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=vn(p)*a;p=p*2.03+17.;a*=.5;}return s;}`;
const V = 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
/** 天空：一个大球，按方向上色 */
function dome(fs: string) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: `varying vec3 d;${NOISE}\nvoid main(){vec3 v=normalize(d),c;${fs}\ngl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`, side: THREE.BackSide, depthWrite: false })); m.renderOrder = -10; m.frustumCulled = false; return m; }
/** 烟柱和扬尘：朝着镜头的一片，边缘用噪声撕碎 */
function smoke(x: number, y: number, z: number, w: number, h: number, c: string, k: number, seed: number, lean = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(c) }, k: { value: k }, s: { value: seed }, l: { value: lean } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform vec3 c;uniform float k,s,l;${NOISE}
void main(){vec2 p=vec2((u.x-.5-l*(u.y*u.y-.3))*2.,u.y);float w=mix(.16,.82,pow(u.y,.8)),n=fb(vec2(p.x*2.6+s,u.y*4.6-s)),e=smoothstep(w,w*.25,abs(p.x)+(n-.5)*.9),a=e*smoothstep(0.,.10,u.y)*smoothstep(1.,.45,u.y+(n-.5)*.5)*smoothstep(.5,.36,abs(u.x-.5))*k*(.45+.9*n);gl_FragColor=vec4(c*(.55+.9*fb(p*3.+s+4.)+.25*p.x),clamp(a,0.,1.));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`, transparent: true, depthWrite: false })); m.position.set(x, y + h / 2, z); return m;
}
const jobs = { run: async (n: string, p: unknown) => n.split(':')[1] === 'draft' ? new Promise(() => {}) : (await tasks[n](p))[0] };
async function get(id: string, chapter: number): Promise<THREE.Object3D> {
  const e: Exhibit = await EXHIBITS[id](), k = { mat: material, chapter, jobs, tell() {}, touch() {} } as unknown as Kit, o = await e.build(k); while (o.userData.busy?.()) await new Promise(q => setTimeout(q, 30));
  o.traverse(x => { const m = x as THREE.Mesh; if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return o;
}
const add = (s: THREE.Object3D, o: THREE.Object3D, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) => { const g = new THREE.Group(); g.add(o); g.position.set(x, y, z); g.rotation.set(rx, ry, rz, 'ZXY'); s.add(g); return g; };
/** 太阳和天光。R 是阴影要罩住的半径，at 是中心 */
function light(s: THREE.Scene, dir: number[], c: string, k: number, at: number[], R: number, fill: string, ground: string, kf: number) {
  const l = new THREE.DirectionalLight(c, k); l.target.position.set(at[0], at[1], at[2]); l.position.set(at[0] + dir[0] * R * 3, at[1] + dir[1] * R * 3, at[2] + dir[2] * R * 3); l.castShadow = true; l.shadow.mapSize.set(4096, 4096); const q = l.shadow.camera; q.left = q.bottom = -R; q.right = q.top = R; q.near = R; q.far = R * 6; l.shadow.normalBias = R * .0015; l.shadow.radius = 3; s.add(l, l.target, new THREE.HemisphereLight(fill, ground, kf));
}
function envOf(s: THREE.Scene, sky: THREE.Mesh, k: number) { const t = new THREE.Scene(); t.add(sky.clone()); const g = new THREE.PMREMGenerator(r); s.environment = g.fromScene(t, 0, .1, 10).texture; s.environmentIntensity = k; g.dispose(); }
/** 沙地：远处起伏，近处有车辙 */
function sand(size: number, amp: number, ruts: number[]) {
  const g = new THREE.PlaneGeometry(size, size, 360, 360); g.rotateX(-Math.PI / 2); const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z), f = Math.min(1, Math.max(0, d - 40) / 300); p.setY(i, (Math.sin(x * .011 + Math.sin(z * .006) * 2) * Math.cos(z * .009 + 1) + .35 * Math.sin(x * .031 + z * .023)) * amp * f - .02); } g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color: '#b08a5c', roughness: .95 }); m.onBeforeCompile = q => { q.vertexShader = q.vertexShader.replace('void main() {', 'varying vec3 vP;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;'); q.fragmentShader = q.fragmentShader.replace('void main() {', `varying vec3 vP;${NOISE}\nfloat hs(vec2 p){float r=0.;${ruts.map(x => `r+=smoothstep(.34,.20,abs(abs(p.x-(${x.toFixed(2)})-.25*sin(p.y*.05))-1.45))*(.6+.4*sin(p.y*34.));`).join('')}return fb(p*1.7)*.10+fb(p*9.)*.025+.018*sin((p.x+p.y*.4+fb(p*.6)*5.)*9.)-r*.10;}\nvoid main() {`)
    .replace('#include <normal_fragment_maps>', '{vec2 p=vP.xz;float e=.03+length(fwidth(p))*.7,h=hs(p);vec3 b=vec3(h-hs(p+vec2(e,0.)),0.,h-hs(p+vec2(0.,e)))/e;normal=normalize(normal+(viewMatrix*vec4(b*1.5,0.)).xyz);}').replace('#include <color_fragment>', 'diffuseColor.rgb*=.78+.44*fb(vP.xz*.35);'); }; const o = new THREE.Mesh(g, m); o.receiveShadow = true; return o;
}
const DUSK = `float y=v.y;vec3 s=normalize(vec3(-.72,.16,-.68));float a=max(dot(v,s),0.);c=mix(vec3(.95,.62,.36),vec3(.20,.31,.48),smoothstep(-.02,.42,y));c=mix(c,vec3(.10,.17,.32),smoothstep(.35,.95,y));c+=vec3(1.5,.82,.36)*(pow(a,9.)*.7+pow(a,90.)*1.4);vec2 q=v.xz/max(y+.10,.05);float n=fb(q*vec2(.55,1.5)+3.),k=smoothstep(.46,.74,n)*smoothstep(.02,.16,y);c=mix(c,mix(vec3(.34,.27,.30),vec3(1.5,.98,.62),pow(a,2.)*.9+.12),k*.75);c=mix(c,vec3(.92,.60,.38),smoothstep(.10,-.02,y));`;

type Shot = () => Promise<void>;
const scenes: Record<string, Shot> = {
  /** 第 500 章，战争胜利的影像之一：飞艇压过沙漠，坦克纵队在下面推进 */
  async fleet() {
    const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(52, W / H, .3, 60000), sky = dome(DUSK); sky.scale.setScalar(5e4); s.add(sky); envOf(s, dome(DUSK), .75); s.fog = new THREE.FogExp2('#c99a6c', .00052); light(s, [-.62, .40, -.35], '#ffd2a0', 5.2, [0, 0, -30], 80, '#8fa6c8', '#8a6a48', .9);
    s.add(sand(9000, 16, [-5.5, 7.5])); const h = await get('heart', 500); h.traverse(x => { x.castShadow = false; }); add(s, h, -10, 455, -1050, -.95, .02);
    for (const [x, z, y] of [[-5.5, -13, .06], [7.5, -34, -.03], [-6, -62, .02], [8.5, -92, -.05], [-4, -130, 0], [10, -175, .04]]) add(s, await get('v_alliance', 500), x, 0, z, y);
    for (const [x, z, w, h2, k, q] of [[-5, -20, 15, 5, .5, 1], [8, -42, 20, 7, .6, 4], [-6, -71, 24, 9, .7, 7], [9, -104, 30, 12, .75, 2], [-4, -146, 40, 16, .8, 9], [10, -200, 60, 22, .8, 5]]) s.add(smoke(x, -1, z, w, h2, '#caa27a', k, q));
    s.add(smoke(-420, -20, -1500, 420, 900, '#3b302c', .95, 11, .35), smoke(640, -20, -2300, 520, 1150, '#40342f', .9, 23, .45), smoke(-1500, -20, -4200, 900, 1500, '#5a4a42', .8, 31, .4));
    c.position.set(1.2, 2.2, 6); c.lookAt(0, 24, -60); r.toneMappingExposure = .92; r.render(s, c);
  },
  /** 第 500 章之二：一名穿动力装甲的士兵和坦克，背后是硝烟 */
  async stand() {
    const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(30, W / H, .1, 60000), sky = dome(DUSK); sky.scale.setScalar(5e4); s.add(sky); envOf(s, dome(DUSK), .8); s.fog = new THREE.FogExp2('#c99a6c', .0011); light(s, [-.72, .42, .30], '#ffd6a8', 5.4, [0, 0, 0], 14, '#8fa6c8', '#8a6a48', .8);
    s.add(sand(9000, 14, [3.2])); add(s, await get('a_p10a', 500), -.05, 0, 0, .30); add(s, await get('v_alliance', 500), 4.6, 0, -12, -.34); add(s, await get('v_alliance', 500), -6.5, 0, -26, .16);
    for (const [x, z, w, h, k, q] of [[2, -16, 14, 5, .6, 3], [-7, -33, 18, 7, .7, 8], [4, -60, 40, 14, .8, 5]]) s.add(smoke(x, -1, z, w, h, '#caa27a', k, q)); s.add(smoke(-80, -10, -420, 150, 330, '#3b302c', .95, 17, .3), smoke(130, -10, -760, 220, 480, '#443630', .9, 41, .4));
    c.position.set(.35, 1.0, 9.4); c.lookAt(.45, 1.75, 0); r.toneMappingExposure = .95; r.render(s, c);
  },
  /** 第 1061 章：猎户号把第一批货送上轨道 */
  async cargo() {
    const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(34, W / H, 10, 4e5), S0 = `c=vec3(.0015,.002,.004);{vec2 q=vec2(atan(v.z,v.x)*210.,v.y*230.);vec2 i=floor(q),f=fract(q)-.5;float k=h2(i);c+=vec3(.9,.95,1.)*step(.985,k)*smoothstep(.22,.0,length(f+(vec2(h2(i+3.),h2(i+9.))-.5)*.5))*(.3+1.6*h2(i+5.));}`, sky = dome(S0); sky.scale.setScalar(3.5e5); s.add(sky); envOf(s, dome(`c=mix(vec3(.02,.03,.05),vec3(.35,.55,.85),smoothstep(.05,-.7,v.y));c+=vec3(9.)*pow(max(dot(v,normalize(vec3(-.6,.45,.55))),0.),60.);`), 1); light(s, [-.6, .45, .55], '#fff4e4', 4.6, [0, 0, 0], 1500, '#1a2438', '#5f86b8', .8);
    const E = new THREE.Mesh(new THREE.SphereGeometry(63710, 256, 160), new THREE.ShaderMaterial({ vertexShader: 'varying vec3 n,d,e;void main(){n=normalize(mat3(modelMatrix)*normal);d=normalize(position);vec4 w=modelMatrix*vec4(position,1.);e=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec3 n,d,e;${NOISE}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 q=i.xy+i.z*vec2(37.,17.);float a=mix(mix(h2(q),h2(q+vec2(1,0)),f.x),mix(h2(q+vec2(0,1)),h2(q+1.),f.x),f.y);q+=vec2(37.,17.);return mix(a,mix(mix(h2(q),h2(q+vec2(1,0)),f.x),mix(h2(q+vec2(0,1)),h2(q+1.),f.x),f.y),f.z);}
float f3(vec3 p){float s=0.,a=.5;for(int i=0;i<8;i++){s+=n3(p)*a;p=p*2.03+17.;a*=.5;}return s;}
void main(){vec3 p=d*9.;float l=f3(p*1.1+4.),g=f3(p*2.+2.),w=f3(p*3.2+vec3(g*2.6,f3(p*1.4)*2.,g)),k=smoothstep(.48,.70,w)*(.45+.8*f3(p*14.));vec3 c=mix(vec3(.010,.040,.095),mix(vec3(.22,.17,.095),vec3(.06,.10,.045),f3(p*5.)),smoothstep(.52,.55,l));c=mix(c,vec3(.80,.84,.88),clamp(k,0.,1.));float s=max(dot(n,normalize(vec3(-.6,.45,.55))),0.),f=pow(1.-max(dot(n,normalize(e)),0.),3.);c=c*(s*2.6+.02)+vec3(.20,.45,1.)*f*(s*1.8+.03);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })); E.position.set(-14000, -66000, -26000); s.add(E);
    const o = await get('orion', 1061); add(s, o, 0, 90, 0, 2.55, .34, .95); c.position.set(500, 700, 4300); c.lookAt(20, 40, 0); r.toneMappingExposure = 1; r.render(s, c);
  },
};
/** 第 514 章：炸鸡店开业广告。一桶炸鸡和一根鸡腿，距离场直接画 */
const CHICKEN = /* glsl */`precision highp float;uniform vec2 uS;uniform vec2 uO;${NOISE}
#define R2(a) mat2(cos(a),-sin(a),sin(a),cos(a))
float sm(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float ell(vec3 p,vec3 r){float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/b;}
float cap(vec3 p,vec3 a,vec3 b,float r,float q){vec3 e=p-a,d=b-a;float t=clamp(dot(e,d)/dot(d,d),0.,1.);return length(e-d*t)-mix(r,q,t);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 q=i.xy+i.z*vec2(37.,17.);float a=mix(mix(h2(q),h2(q+vec2(1,0)),f.x),mix(h2(q+vec2(0,1)),h2(q+1.),f.x),f.y);q+=vec2(37.,17.);return mix(a,mix(mix(h2(q),h2(q+vec2(1,0)),f.x),mix(h2(q+vec2(0,1)),h2(q+1.),f.x),f.y),f.z);}
float crust(vec3 p){return abs(n3(p*5.+n3(p*3.)*1.8)-.5)*.085+abs(n3(p*12.)-.5)*.040+n3(p*31.)*.012;}
int mid;float md;void put(float d,int m){if(d<md){md=d;mid=m;}}
/* 鸡腿：下面是骨头 */
void leg(vec3 p,float s,float id){p/=s;float b=ell(p-vec3(0.,.42,0.),vec3(.36,.46,.33));b=sm(b,cap(p,vec3(0.,.15,0.),vec3(.02,-.36,0.),.24,.115),.22);float c=b<.12?crust(p+id):0.;put((b-c)*s*.62,1);float k=cap(p,vec3(.02,-.34,0.),vec3(.03,-.66,0.),.062,.058);k=sm(k,length(p-vec3(-.03,-.70,.01))-.085,.05);k=sm(k,length(p-vec3(.09,-.69,-.01))-.080,.05);put(k*s,2);}
float map(vec3 p){md=1e3;mid=0;vec3 q=p-vec3(0.,-.86,0.);
 {float r=length(q.xz),y=clamp(q.y/1.36,-.01,1.01),R=mix(.70,.98,y),o=max(abs(r-R)*.96-.012,abs(q.y-.68)-.68);put(o*.9,3);float rim=length(vec2(r-.985,q.y-1.36))-.030;put(rim,4);put(max(r-.70,abs(q.y)-.02),3);}
 for(int i=0;i<9;i++){float f=float(i),a=f*2.399+.5,R=i<1?0.:i<5?.40:.62;vec3 e=q-vec3(cos(a)*R,1.36+(i<1?.52:i<5?.30:.08)+.05*sin(f*3.),sin(a)*R);e.xz*=R2(a*1.7);e.xy*=R2(.7+f*1.3);if(length(e)<1.1)leg(e,.60+.06*sin(f*5.),f*3.7);else put(length(e)-.9,1);}
 {vec3 e=p-vec3(.34,1.72,.74);e.xy*=R2(-.62);e.yz*=R2(.22);leg(e,1.02,21.);}
 put(p.y+.88,5);return md;}
vec3 nrm(vec3 p){vec2 e=vec2(.0016,-.0016);return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}
float sh(vec3 p,vec3 l){float t=.03,k=1.;for(int i=0;i<34;i++){float d=map(p+l*t);k=min(k,10.*d/t);t+=clamp(d,.02,.16);if(k<.01||t>3.)break;}return clamp(k,0.,1.);}
float ao(vec3 p,vec3 n){float s=0.,w=1.;for(int i=1;i<6;i++){float h=.05*float(i);s+=(h-map(p+n*h))*w;w*=.7;}return clamp(1.-2.*s,0.,1.);}
vec3 bg(vec2 u){vec3 c=vec3(.70,.105,.035);c=mix(c,vec3(.93,.23,.055),smoothstep(1.35,.1,length((u-vec2(0.,.35))*vec2(1.,.62))));return c;}
vec3 env(vec3 d){return vec3(1.,.97,.92)*(.22+2.1*smoothstep(.25,.75,d.y)*smoothstep(1.1,.2,abs(d.x+.45))+1.4*smoothstep(.72,.95,d.x)*smoothstep(.9,.2,abs(d.y)))+vec3(.35,.09,.03)*smoothstep(.1,-.8,d.y);}
void main(){vec2 u=(gl_FragCoord.xy-uO)/uS*2.-1.;u.y*=2.;vec3 ro=vec3(0.,1.15,7.6),ta=vec3(0.,.55,0.),w=normalize(ta-ro),x=normalize(cross(w,vec3(0.,1.,0.))),y=cross(x,w),v=normalize(w*4.7+x*u.x*1.0+y*u.y*1.0);float t=4.5;bool h=false;for(int k=0;k<220;k++){float d=map(ro+v*t);if(d<.0007*t){h=true;break;}t+=d*.85;if(t>13.)break;}
 vec3 c=bg(u);if(h){vec3 p=ro+v*t;map(p);int m=mid;if(m==5){float s=0.;vec3 L=normalize(vec3(-.5,.9,.45));s=sh(p,L);float f=smoothstep(3.6,1.,length(p.xz));c=mix(c,c*(.35+.65*s)*mix(.55,1.,ao(p,vec3(0.,1.,0.))),f);}
  else{vec3 n=nrm(p),L=normalize(vec3(-.5,.75,.6)),a=vec3(.8),r=reflect(v,n);float A=ao(p,n),S=sh(p+n*.012,L),g=.4,sp=.25;if(m==1){float k=n3(p*7.+3.),q=n3(p*26.);a=mix(vec3(.36,.115,.018),vec3(.74,.33,.065),smoothstep(.25,.75,k));a=mix(a,vec3(.88,.53,.16),smoothstep(.60,.85,q)*.55);a*=.82+.35*n3(p*60.);sp=.16;g=.5;}
   else if(m==2){a=vec3(.90,.83,.70)*(.85+.25*n3(p*20.));}else if(m==3){float an=atan(p.x,p.z),s=step(.5,fract(an*2.2282+.25)),yy=p.y+.86;a=mix(vec3(.94,.92,.88),vec3(.80,.045,.03),s);float d=length(vec2(an*.86,yy-.70))-.40;a=mix(a,vec3(.94,.92,.88),smoothstep(.008,-.008,d));
     {/* 一只简单的公鸡头：鸡冠三个圆、喙、眼睛 */vec2 z=vec2(an*.86,yy-.70);float b=length((z-vec2(0.,-.06))*vec2(1.,.86))-.185,cx=min(min(length(z-vec2(-.10,.145))-.070,length(z-vec2(.0,.185))-.082),length(z-vec2(.10,.145))-.068);a=mix(a,vec3(.80,.045,.03),smoothstep(.006,-.006,cx));a=mix(a,vec3(.98,.70,.12),smoothstep(.006,-.006,b));float be=max(abs(z.x)*1.1+(z.y+.02)*-.8-.09,z.y+.02);be=max(abs(z.x)+abs(z.y+.075)*1.25-.080,-1.);a=mix(a,vec3(.88,.28,.03),smoothstep(.006,-.006,be));a=mix(a,vec3(.04),smoothstep(.006,-.006,min(length(z-vec2(-.085,.02)),length(z-vec2(.085,.02)))-.022));a=mix(a,vec3(.80,.045,.03),smoothstep(.006,-.006,length((z-vec2(0.,-.185))*vec2(1.5,1.))-.055));}g=.5;sp=.25;}
   else if(m==4){a=vec3(.93,.91,.87);}
   float nl=max(dot(n,L),0.)*S,F=.04+.96*pow(1.-max(dot(n,-v),0.),5.);vec3 H=normalize(L-v);c=a*(nl*2.3*vec3(1.,.95,.86)+(.34+.22*n.y)*A+vec3(.55,.16,.06)*max(-n.y,0.)*.35*A+max(dot(n,normalize(vec3(.95,.15,.1))),0.)*.45*A)+env(r)*F*A*sp*1.6+pow(max(dot(n,H),0.),m==1?34.:60.)*S*sp*1.1;if(m==1)c+=a*a*vec3(.9,.4,.1)*.22;}}
 c=c*.92;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));gl_FragColor=vec4(c,1.);}`;
scenes.chicken = async () => {
  const s = new THREE.Scene(), m = new THREE.ShaderMaterial({ uniforms: { uS: { value: new THREE.Vector2(W, H) }, uO: { value: new THREE.Vector2() } }, vertexShader: 'void main(){gl_Position=vec4(position.xy*2.,0.,1.);}', fragmentShader: CHICKEN.replace('precision highp float;', '') }); s.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m)); s.children[0].frustumCulled = false; r.toneMapping = THREE.NoToneMapping; r.setScissorTest(true); const c = new THREE.PerspectiveCamera(); for (let q = 0; q < 32; q++) { r.setScissor(0, q * 64, W, 64); r.render(s, c); r.getContext().finish(); await new Promise(k => setTimeout(k)); } r.setScissorTest(false); r.toneMapping = THREE.ACESFilmicToneMapping;
};
Object.assign(window, { names: Object.keys(scenes), draw: async (n: string) => { const t = performance.now(); r.shadowMap.needsUpdate = true; await scenes[n](); const e = r.getContext().getError(), u = cv.toDataURL('image/png'); return { u, ms: Math.round(performance.now() - t), e }; } });
