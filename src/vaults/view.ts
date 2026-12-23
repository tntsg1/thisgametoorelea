// 404 号避难所的显示：按需生成、分级显示、剖切和挖洞范围。只在剖面打开或镜头进入地下时占用绘制调用。
import * as THREE from 'three';
import type { Mount, World } from '../../contracts/world.ts';
import { anchorAt, type SiteFrame } from '../shared/geo.ts';
import type { Chunk } from './kit.ts';
import { FILES, LAYERS, SIGN, SRC } from './layers.ts';
import { Pit } from './pit.ts';
import { DADO, ENTRY, LEVELS, MAPS } from './v404.ts';

/** off 地面；all 阶梯剖面；1–7 单层俯视 */
export type Mode = 'off' | 'all' | number;
const CEIL = [5, 5, 5, 5, 5, 5, 7.5], WING = new Set(['lab', 'grow', 'grow2', 'ware', 'gate', 'tun', 'tunN', 'tunS', 'desk', 'x', 'off']);
/** 阶梯剖切：第 k 层保留到朝镜头方向多少米，下一层多露出约十米 */
const STEP = [-2, 11, 24, 37, 50, 63, 78], WALK = 1e4;
/** 反弹光的强度和颜色，相对正午地面照度 */
const FILL = .34, TINT = new THREE.Vector3(1, .93, .82);
const ease = (a: number, b: number, dt: number, k = 5) => a + (b - a) * (1 - Math.exp(-dt * k));

const VERT = `attribute vec4 nor;attribute vec4 col;attribute vec4 lit;varying vec3 vP,vN,vL;centroid varying vec3 vK;varying vec4 vC;varying vec2 vU;flat varying float vM;
void main(){vP=vK=position;vN=nor.xyz/127.;vM=nor.w;vC=col;vL=lit.rgb*4.;vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const FRAG = `precision highp sampler2DArray;uniform sampler2DArray uCol,uDet,uMap;uniform sampler2D uSign;uniform float uMet[${LAYERS}];uniform vec3 uEye,uSun;uniform vec3 uFill;uniform float uDay,uGain,uR[7];uniform vec4 uRect[8],uDado[7];
uniform float uY[7],uH[7],uD[7],uOn[7],uTop,uWing,uMode;uniform vec2 uDir;varying vec3 vP,vN,vL;centroid varying vec3 vK;varying vec4 vC;varying vec2 vU;flat varying float vM;
vec3 bump(vec3 P,vec3 N,vec2 uv,vec2 n){vec3 a=dFdx(P),b=dFdy(P);vec2 s=dFdx(uv),t=dFdy(uv);vec3 p=cross(b,N),q=cross(N,a),T=p*s.x+q*t.x,B=p*s.y+q*t.y;float m=1./sqrt(max(max(dot(T,T),dot(B,B)),1e-12));return normalize(N+(T*n.x+B*n.y)*m);}
/* 板缝：按米画，返回 x 暗缝、y 缝边的受光棱 */
vec2 seam(vec2 u,vec2 s,float w){vec2 f=fwidth(u)*.75+1e-5,q=abs(fract(u/s+.5)-.5)*s,a=1.-smoothstep(vec2(w)-f*.5,vec2(w)+f,q),b=1.-smoothstep(vec2(w*2.4)-f*.5,vec2(w*2.4)+f,q);vec2 k=min(vec2(1.),w*2./f);return vec2(max(a.x*k.x,a.y*k.y),max(b.x*k.x,b.y*k.y));}
vec2 look(vec2 p,int lv,float lod){int m=lv==2&&p.x>60.?7:lv;vec3 r=uRect[m].xyz;vec2 q=(p-r.xy)*r.z;if(min(q.x,q.y)<.002||max(q.x,q.y)>.998)return vec2(1.,0.);return textureLod(uMap,vec3(q,float(m)),lod).rg;}
void main(){
  float d=vK.y>uY[0]+6.9&&length(vK.xz)>12.?uD[0]:-1e4;int lv=0;for(int k=0;k<7;k++){if(vK.y<uY[k]+uH[k]-.14)d=uD[k];if(vK.y<uY[k]+uH[k]+.6)lv=k;}
  if(uMode>.5&&uMode<1.5){float q=dot(vK.xz,uDir);bool core=length(vK.xz)<6.3&&vK.y<uY[0]+uH[0]-.14;if(!core&&(q>d||(uWing>.5&&d<1e3&&vK.y>uY[2]+uH[2]-.14&&vK.y<uY[2]+8.)))discard;}
  if(vK.y>uTop&&uMode>.5)discard;
  int m=int(vM+.5);if(!gl_FrontFacing&&m!=12){gl_FragColor=vec4(vec3(.1,.102,.105)*(1.+.8*uDay)*uGain,1.);return;}
  float on=uOn[lv],h=vP.y-uY[lv],H=uH[lv];vec3 N=normalize(vN),V=normalize(uEye-vP),paint=vC.rgb*vC.rgb;float dist=length(uEye-vP);
  if(m==14){vec2 w=fwidth(vU)*float(${SIGN});float c=texture(uSign,vU).r;if(c<.5)discard;}
  vec2 uv=vU/uMet[m];vec4 t=texture(uCol,vec3(uv,float(m))),q=texture(uDet,vec3(uv,float(m)));vec3 n=bump(vP,N,uv,(q.xy-.502)*2.);float ro=q.z,cav=q.w,side=1.-smoothstep(.3,.6,abs(N.y));
  if(m==0){vec2 s=seam(vU,vec2(1.8,2.6),.004);cav*=1.-.6*s.x;paint*=1.+.12*(s.y-s.x);}
  else if(m==3){vec2 s=seam(vU,vec2(.6),.0025);cav*=1.-.42*s.x;ro+=.35*s.x;}
  else if(m==15){vec2 s=seam(vU,vec2(3.6),.005);cav*=1.-.5*s.x;ro+=.3*s.x;}
  /* 房间以外的面（外壳、层间）受坑里的天光和岩壁反光 */
  float rr=length(vP.xz);bool room=h>-.1&&h<H+.1&&!(h>H-.4&&h<H-.02&&n.y>.5)&&(rr<uR[lv]-.1||(lv==2&&vP.x>58.&&(vP.x<163.6&&abs(vP.z)<34.6||vP.x>165.6&&vP.x<176.4))||(lv==1&&vP.x>57.&&vP.x<76.9&&abs(vP.z)<9.8))&&!(lv==0&&(abs(vP.x)>52.2||vP.z<-16.4||(vP.z>14.2&&abs(vP.x)>9.2)));
  if(room&&(m==0||m==4)&&side>.5){vec4 D=uDado[lv];float f=fwidth(h);if(D.w>0.)paint=mix(paint,D.rgb*D.rgb*mix(.86,1.,smoothstep(0.,.04,abs(h-D.w+.05))),1.-smoothstep(D.w-f*.5,D.w+f*.5,h));paint=mix(paint,vec3(.045,.047,.05),(1.-smoothstep(.13-f*.5,.13+f*.5,h))*.85);}
  /* 遮蔽：地面直接取，竖面取墙脚外侧一点，越高越弱；墙顶和天花板交界也暗一些 */
  float ao=1.;if(N.y>.6&&h<.4)ao=look(vP.xz,lv,0.).r;else if(side>.2)ao=mix(look(vP.xz+N.xz*.2,lv,1.).r,1.,smoothstep(-.1,1.3,h));if(m==0||m==4||m==1)ao*=mix(.72,1.,smoothstep(0.,.55,H-h));ao*=cav;
  vec3 A=t.rgb*paint,up=vec3(0.,1.,0.),Ld=normalize(N+up*(N.y>-.5?.8:0.));float df=clamp(dot(n,Ld)/max(.25,dot(N,Ld)),.3,1.5);
  float metal=m==5?.78:0.;vec3 L=vL*on*ao,R=reflect(-V,normalize(mix(N,n,.22)));
if(!room)L=vL*.1+uFill*(.55+.75*max(0.,n.y)+.5*max(0.,dot(n,uSun)))*mix(1.,.45,smoothstep(0.,-90.,vP.y));float nv=max(0.,dot(n,V)),fr=pow(1.-nv,5.),gl=1.-ro;vec3 F=mix(vec3(.04),A,metal);F+=(max(vec3(gl*gl),F)-F)*fr;
  /* 反射：抬头方向落在天花板上，查那里有没有灯；其余方向用当地的平均照度 */
  float lamp=0.;if(R.y>.08&&h<H-.4){vec2 c=vP.xz+R.xz/R.y*(H-h);float g=length(c-vP.xz);lamp=look(c,lv,clamp(ro*7.-.5,0.,6.)).g*exp(-g*.09)*(1.-smoothstep(.75,1.,ro));}
  float env=.35+.75*smoothstep(-.3,.9,R.y);vec3 warm=normalize(vL+.02)*1.732;
  vec3 c=A*L*df*(1.-metal)+F*(L*env*1.25+warm*lamp*on*mix(9.,2.2,smoothstep(.2,.7,ro))*(.35+.65*ao));
  c+=A*uDay*(.055+.08*max(0.,n.y)+.06*max(0.,dot(n,uSun)))*ao;float e=vC.a*2.6*max(.1,on);
  if(m==11&&vC.a>.35&&vC.a<.6){vec2 g=vU/.05;float r0=floor(g.y),hh=fract(sin(r0*12.98+floor(vU.x*2.5)*78.2)*43758.5),w=max(fwidth(g.y),1e-3),ln=step(fract(vU.x*2.5),.25+hh*.6)*smoothstep(.45-w,.45+w,fract(g.y))*(1.-smoothstep(.6,2.,w));e*=mix(.16,1.,max(ln,.22*smoothstep(.5,2.,w)));}
  c+=vC.rgb*vC.rgb*e;gl_FragColor=vec4(c*uGain,1.);}`;

export class Shelter {
  mode: Mode = 'off'; ready = 0; site!: SiteFrame; cx = 0; cz = 0; base = 0; /** 只留说明，几何数据已经在显存里 */ readonly chunks: { c: Omit<Chunk, 'pos' | 'nor' | 'uv' | 'col' | 'lit' | 'idx'> & { n: number }; mesh: THREE.Mesh; level: number }[] = []; info = { 三角: 0, 绘制: 0, 生成毫秒: 0 };
  /** 相对避难所中心的镜头位置 */ readonly eye = new THREE.Vector3(1e9, 1e9, 1e9); inside = 0;
  private group = new THREE.Group(); private mount?: Mount; private shade?: Mount; private solids: THREE.Mesh[] = []; private mats: THREE.ShaderMaterial[] = []; private state: 'idle' | 'busy' | 'done' = 'idle';
  private pit?: Pit; private box = [0, 0, 0, 0, 0, 0]; private sent = [1e9, 0, 0, 0, 0, 0]; private open = 0; private wide = [0, 0, 0, 0]; private dir = new THREE.Vector2(0, 1); private U: Record<string, { value: any }>; private maps = new THREE.DataArrayTexture(new Uint8Array(1024 * 1024 * 2 * MAPS.length).fill(255), 1024, 1024, MAPS.length);
  constructor(private w: World) {
    const m = this.maps; m.format = THREE.RGFormat; m.minFilter = THREE.LinearMipmapLinearFilter; m.magFilter = THREE.LinearFilter; m.generateMipmaps = true; m.needsUpdate = true; for (let i = 1, a = m.image.data as Uint8Array; i < a.length; i += 2) a[i] = 0;
    const blank = (srgb: boolean) => { const t = new THREE.DataArrayTexture(new Uint8Array(4 * LAYERS).fill(srgb ? 200 : 128), 1, 1, LAYERS); t.needsUpdate = true; return t; };
    this.U = { uCol: { value: blank(true) }, uDet: { value: blank(false) }, uMet: { value: SRC.map(s => s.metres) }, uMap: { value: this.maps }, uSign: { value: new THREE.Texture() }, uRect: { value: MAPS.map(m => new THREE.Vector4(m[1], m[2], 1 / m[3], 0)) }, uDado: { value: DADO.map(d => new THREE.Vector4(...d)) }, uEye: { value: this.eye }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uDay: { value: 0 }, uFill: { value: new THREE.Vector3() }, uR: { value: LEVELS.map(l => l.r) }, uGain: { value: 1 }, uY: { value: LEVELS.map(l => l.y) }, uH: { value: CEIL }, uD: { value: STEP.map(() => WALK) }, uOn: { value: LEVELS.map(() => 1) }, uTop: { value: 1e5 }, uMode: { value: 0 }, uDir: { value: this.dir } };
    for (const wing of [0, 1]) this.mats.push(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...this.U, uWing: { value: wing } }, side: THREE.DoubleSide }));
    this.locate();
  }
  /** 位置一律取自坐标表 */
  locate() { const a = anchorAt('v404', this.w.chapter); if (!a) return; this.site = a.site; this.cx = a.x - ENTRY[0]; this.cz = a.z - ENTRY[1]; this.base = this.w.groundAt(a.site.key, a.x, a.z); this.mount?.move(this.cx, this.base, this.cz); }
  load() {
    if (this.state !== 'idle') return; this.state = 'busy'; const { w } = this, t0 = performance.now(); this.mount = w.mount(this.group, this.site.key, this.cx, this.base, this.cz, { radius: 900, castShadow: false, cut: false }); this.group.userData.id = 'v404'; this.makeShade(); this.pit = new Pit(w, this.site.key, this.cx, this.base, this.cz);
    void (async () => { const files: Record<string, ArrayBuffer> = {}; await Promise.all(FILES.map(async f => { files[f] = (await w.assets.bytes(`assets/tex/${f}.webp`)).slice(0); })); const r = await w.jobs.run<{ colour: Uint8Array; detail: Uint8Array; sign: Uint8Array; size: number }>('vault:tex', { files }, { priority: 30, transfer: Object.values(files) });
      for (const [k, d, srgb] of [['uCol', r.colour, true], ['uDet', r.detail, false]] as const) w.jobs.upload(() => { const t = new THREE.DataArrayTexture(d as any, r.size, r.size, LAYERS); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; w.renderer.initTexture(t); this.U[k].value.dispose(); this.U[k].value = t; }); w.jobs.upload(() => { const t = new THREE.DataTexture(r.sign as any, SIGN, SIGN, THREE.RedFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; this.U.uSign.value = t; }); })().catch(e => console.error('避难所贴图加载失败', e));
    let left = LEVELS.length; for (const l of LEVELS) w.jobs.run<{ chunks: Chunk[]; maps: Uint8Array[] }>('vault:404', { level: l.k }, { priority: 40 - l.k }).then(({ chunks: cs, maps }) => { let q = 0; MAPS.forEach((d, i) => { if (d[0] !== l.k) return; const a = maps[q++]; w.jobs.upload(() => { (this.maps.image.data as Uint8Array).set(a, i * a.length); this.maps.addLayerUpdate(i); this.maps.needsUpdate = true; }, 12); }); for (const c of cs) w.jobs.upload(() => this.add(c, l.k), 20 - c.lod); w.jobs.upload(() => { this.ready++; if (!--left) { this.state = 'done'; this.info.生成毫秒 = Math.round(performance.now() - t0); } }, 10); }).catch(e => console.error(`404 第 ${l.k} 层生成失败`, e));
  }
  /** 投影用的外壳：模型有上百万个面，每级阴影都画一遍太贵，用几个圆柱和长方体代替。它们不在任何图层里，主画面不画；引擎给投影物体打开阴影图层后，只在阴影里出现 */
  private makeShade() {
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }), B3 = LEVELS[2].y, box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const list: THREE.BufferGeometry[] = [...LEVELS.map((l, i) => new THREE.CylinderGeometry(l.r, l.r, CEIL[i], 40).translate(0, l.y + CEIL[i] / 2, 0)), box(60, B3, -28, 164, B3 + 6, 28), box(165, B3, -90, 177, B3 + 6, 90), box(-2.7, LEVELS[0].y, 43.3, 2.7, 0, 48.7), box(-52, LEVELS[0].y, -16, 52, LEVELS[0].y + 5, 14), box(-9, LEVELS[0].y, 14, 9, LEVELS[0].y + 6, 50), box(LEVELS[1].r, LEVELS[1].y, -10, LEVELS[1].r + 19, LEVELS[1].y + 5, 10)];
    for (const q of list) { const o = new THREE.Mesh(q, m); o.matrixAutoUpdate = false; o.raycast = () => {}; o.layers.disableAll(); g.add(o); this.solids.push(o); } this.shade = this.w.mount(g, this.site.key, this.cx, this.base, this.cz, { radius: 215, cut: false }); this.shade.visible = false;
  }
  private add(c: Chunk, level: number) {
    const g = new THREE.BufferGeometry(), at = (n: string, a: THREE.TypedArray, s: number, z = false) => g.setAttribute(n, new THREE.BufferAttribute(a, s, z)), y = LEVELS[level - 1].y; for (let i = 1; i < c.pos.length; i += 3) c.pos[i] += y; at('position', c.pos, 3); at('nor', c.nor, 4); at('uv', c.uv, 2); at('col', c.col, 4, true); at('lit', c.lit, 4, true); g.setIndex(new THREE.BufferAttribute(c.idx, 1)); c.centre[1] += y; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...c.centre), c.radius);
    const mesh = new THREE.Mesh(g, this.mats[WING.has(c.key.split('|')[1]) ? 1 : 0]); mesh.matrixAutoUpdate = false; mesh.raycast = () => {}; mesh.visible = false; this.group.add(mesh); this.chunks.push({ c: { key: c.key, lod: c.lod, when: c.when, base: c.base, centre: c.centre, radius: c.radius, n: c.idx.length }, mesh, level }); this.info.三角 += c.idx.length / 3; g.setDrawRange(0, c.base);
    const drop = function (this: THREE.BufferAttribute) { (this as any).array = new (this.array.constructor as any)(0); }; for (const a of [...Object.values(g.attributes), g.index!]) (a as THREE.BufferAttribute).onUpload(drop); this.w.prime(g); // 立刻传到显存，不在内存里留副本
  }
  set(m: Mode) { if (m !== 'off') this.load(); this.mode = m; }
  /** 阶梯剖面里某一层右侧边缘的位置，放楼层名 */
  edge(k: number): [number, number, number] { const l = LEVELS[k - 1], d = STEP[k - 1] - 4, r = Math.sqrt(Math.max(0, l.r * l.r - d * d)) * .86, { x, y } = this.dir; return [x * d + y * r, l.y + 1.6, y * d - x * r]; }
  /** flyTo 的 y 相对目标点的地面，这里把相对入口地面的高度换算过去 */
  lift(y: number, x: number, z: number) { return y + this.base - this.w.groundAt(this.site.key, x, z); }
  /** 当前模式的取景：供界面飞过去 */
  frame(): { siteKey: string; x: number; z: number; y: number; distance: number; tilt: number; heading: number } { const m = this.mode, l = typeof m === 'number' ? LEVELS[m - 1] : undefined, wide = m === 3, x = this.cx + (wide ? 50 : 0), z = this.cz + (l ? l.r * .16 : 8); return { siteKey: this.site.key, x, z, y: this.lift(l ? l.y : -66, x, z), distance: l ? (wide ? 262 : l.r * 2.45) : 262, tilt: l ? 34 : 50, heading: l ? 0 : 152 }; }
  update(dt: number) {
    const { w, eye, U } = this; if (!this.site) return; const p = this.site.toLocal(w.camera.pos as any); eye.set(p[0] - this.cx, p[1] - this.base, p[2] - this.cz); if (Number.isNaN(eye.x)) eye.set(1e9, 1e9, 1e9);
    const near = Math.hypot(eye.x, eye.y, eye.z); if (this.state === 'idle') { if (near < 1100) this.load(); return; }
    // 镜头在某一层的室内时按漫游显示：不剖切，只画这一层
    const r = Math.hypot(eye.x, eye.z), away = eye.x * this.dir.x + eye.z * this.dir.y; let k = LEVELS.findIndex(l => eye.y > l.y && eye.y < l.y + CEIL[l.k - 1] + .3); if (k >= 0) { const l = LEVELS[k], wing = k === 2 && (eye.x > 58 && eye.x < 164 && Math.abs(eye.z) < 36 || eye.x > 165 && eye.x < 177), b1 = k === 0 && Math.abs(eye.x) < 52 && eye.z > -17 && eye.z < 50; if (!(k ? r < l.r || wing : b1) || (typeof this.mode === 'number' ? this.mode !== l.k : this.mode === 'all' && !wing && away > STEP[k])) k = -1; } this.inside = k + 1;
    const on = this.mode !== 'off'; this.open = ease(this.open, on ? 1 : 0, dt, on ? 3 : 7); if (!on && this.open < .02) this.open = 0; const active = this.open > 0 || !!this.inside; this.mount!.visible = active; this.shade!.visible = active && !this.inside; w.setInterior(this.inside ? 1 : this.open * Math.min(1, Math.max(0, (900 - near) / 500)), !!this.inside); if (!active) { if (this.sent[0] < 1e8) { w.setCut(undefined); this.pit!.hide(); this.sent[0] = 1e9; this.box = [0, 0, 0, 0, 0, 0]; } this.info.绘制 = 0; return; }
    if (!this.inside && r > 4) { const a = Math.atan2(this.dir.y, this.dir.x), b = Math.atan2(eye.z, eye.x), d = b - a - Math.PI * 2 * Math.round((b - a) / Math.PI / 2), q = a + d * (1 - Math.exp(-dt * 6)); this.dir.set(Math.cos(q), Math.sin(q)); }
    const m = this.mode, single = typeof m === 'number', L = single ? LEVELS[m - 1] : undefined; U.uMode.value = this.inside ? 0 : single ? 2 : 1; U.uTop.value = L && !this.inside ? L.y + CEIL[L.k - 1] - .15 : 1e5; STEP.forEach((s, i) => { U.uD.value[i] = this.inside ? WALK : s; });
    LEVELS.forEach((l, i) => { U.uOn.value[i] = ease(U.uOn.value[i], w.chapter >= l.open ? 1 : .32, dt, 3); }); const f = this.site.basis(this.cx, this.cz), s = w.sun; U.uSun.value.set(s[0] * f[0] + s[1] * f[1] + s[2] * f[2], s[0] * f[3] + s[1] * f[4] + s[2] * f[5], s[0] * f[6] + s[1] * f[7] + s[2] * f[8]); U.uDay.value = this.inside ? 0 : Math.max(.05, Math.min(1, U.uSun.value.y * 3)) * this.open; this.pit!.fill.value.setScalar(Math.max(.012, Math.min(1, U.uSun.value.y * 2.5)) * FILL).multiply(TINT); U.uFill.value.copy(this.pit!.fill.value).multiplyScalar(2.2); U.uGain.value = ease(U.uGain.value, this.inside ? 1 : 1 - .8 * ((w as { night?: number }).night ?? 0), dt, 4); // 夜里坑外全黑，自动曝光会升高，外部视角要压低，否则发白
    this.cut(dt, L); let n = 0; const ql = { low: .5, medium: .75, high: 1, ultra: 1.6 }[w.quality]; const far = [1e9, 520 * ql, 95 * ql];
    for (const { c, mesh, level } of this.chunks) { const key = c.key.split('|')[1], out = key === 'tunN' || key === 'tunS' || key === 'shaft'; let v = this.inside ? level === this.inside : single ? level === m : true; if (v && out && !this.inside) v = key === 'shaft' && !single; if (v && key === 'apron') v = single; if (v && c.when && (w.chapter < c.when[0] || w.chapter > c.when[1])) v = false; if (v && c.lod) v = Math.max(0, eye.distanceTo(mesh.geometry.boundingSphere!.center) - c.radius) < far[c.lod]; mesh.visible = v; if (v) { n++; if (c.n !== c.base || c.lod === 1) mesh.geometry.setDrawRange(0, Math.max(0, eye.distanceTo(mesh.geometry.boundingSphere!.center) - c.radius) < 26 * ql ? Infinity : c.base); } } this.info.绘制 = n; this.solids.forEach((o, i) => { o.visible = !single ? i < 10 : m === 1 ? i === 10 || i === 11 : i === m - 1 || m === 2 && i === 12 || m === 3 && (i === 7 || i === 8); });
  }
  private own = false;
  /** 挖开的范围：罩住要看的楼层，并朝镜头一侧放宽，让斜上方的视线能到底。每一侧只有放宽和收紧两种状态，转过阈值才切换：引擎每次 setCut 都要重建坑壁、重画阴影，不能每帧都改 */
  private cut(dt: number, L?: (typeof LEVELS)[number]) {
    const h = L ? L.r + 12 : 94, east = !L || L.k === 3 ? 184 : L.k === 2 ? 90 : h, floor = L ? L.y - 2.1 : -114.5, E = Math.min(165, -floor * 1.25), d = this.dir, o = this.open, W = this.wide; [-d.x, -d.y, d.x, d.y].forEach((v, i) => { W[i] = v > (W[i] ? .26 : .36) ? 1 : 0; });
    const T = [-h - E * W[0], floor, -h - E * W[1], east + E * W[2], 40, h + E * W[3]], B = this.box, first = B[1] === 0;
    for (let i = 0; i < 6; i++) B[i] = first ? (i === 1 ? -1 : i === 4 ? 40 : T[i]) : Math.abs(T[i] - B[i]) < .6 ? T[i] : ease(B[i], T[i], dt, 7); if (o < 1 && this.mode === 'off') B[1] = floor * o; const own = this.pit!.ready; if (own === this.own && B.every((v, i) => Math.abs(v - this.sent[i]) < .25)) { this.pit!.still(this.eye); return; } this.sent = [...B]; this.own = own;
    this.w.setCut({ siteKey: this.site.key, box: [B[0] + this.cx, B[1] + this.base, B[2] + this.cz, B[3] + this.cx, B[4] + this.base, B[5] + this.cz], walls: !own }); this.pit!.set(B, this.eye, !L && this.mode !== 'off');
  }
  dispose() { this.pit?.dispose(); this.mount?.dispose(); this.shade?.dispose(); for (const o of this.solids) o.geometry.dispose(); for (const { mesh } of this.chunks) mesh.geometry.dispose(); this.w.setCut(undefined); this.w.setInterior(0); }
}
