// 404 号避难所的显示：按需生成、分级显示、剖切、坑壁。只在剖面打开或镜头进入地下时占用绘制调用。
import * as THREE from 'three';
import type { Mount, World } from '../../contracts/world.ts';
import { anchorAt, type SiteFrame } from '../shared/geo.ts';
import type { Chunk } from './kit.ts';
import { FILES, LAYERS, SRC } from './layers.ts';
import { ENTRY, LEVELS } from './v404.ts';

/** off 地面；all 阶梯剖面；1–7 单层俯视 */
export type Mode = 'off' | 'all' | number;
const CEIL = [5, 5, 5, 5, 5, 5, 7.5], WING = new Set(['lab', 'grow', 'grow2', 'ware', 'gate', 'tun', 'tunN', 'tunS', 'desk', 'x', 'off']);
/** 阶梯剖切：第 k 层保留到朝镜头方向多少米，下一层多露出约十米 */
const STEP = [-2, 11, 24, 37, 50, 63, 78], WALK = 1e4;
const ease = (a: number, b: number, dt: number, k = 5) => a + (b - a) * (1 - Math.exp(-dt * k));

const VERT = `attribute vec4 nor;attribute vec4 col;attribute vec4 lit;varying vec3 vP,vN,vL;centroid varying vec3 vK;varying vec4 vC;varying vec2 vU;flat varying float vM;
void main(){vP=vK=position;vN=nor.xyz/127.;vM=nor.w;vC=col;vL=lit.rgb*4.;vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const COMMON = `precision highp sampler2DArray;uniform sampler2DArray uCol,uDet;uniform float uMet[${LAYERS}];uniform vec3 uEye,uSun;uniform float uDay;
vec3 bump(vec3 P,vec3 N,vec2 uv,vec2 n){vec3 a=dFdx(P),b=dFdy(P);vec2 s=dFdx(uv),t=dFdy(uv);vec3 p=cross(b,N),q=cross(N,a),T=p*s.x+q*t.x,B=p*s.y+q*t.y;float m=1./sqrt(max(max(dot(T,T),dot(B,B)),1e-12));return normalize(N+(T*n.x+B*n.y)*m);}`;
const FRAG = `${COMMON}
uniform float uY[7],uH[7],uD[7],uOn[7],uTop,uWing,uMode;uniform vec2 uDir;varying vec3 vP,vN,vL;centroid varying vec3 vK;varying vec4 vC;varying vec2 vU;flat varying float vM;
void main(){
  float d=vK.y>uY[0]+6.9&&length(vK.xz)>12.?uD[0]:-1e4,on=uOn[0];for(int k=0;k<7;k++){if(vK.y<uY[k]+uH[k]-.14){d=uD[k];}if(vK.y<uY[k]+uH[k]+.6)on=uOn[k];}
  if(uMode>.5&&uMode<1.5){float q=dot(vK.xz,uDir);bool core=length(vK.xz)<6.3&&vK.y<uY[0]+uH[0]-.14;if(!core&&(q>d||(uWing>.5&&d<1e3&&vK.y>uY[2]+uH[2]-.14&&vK.y<uY[2]+8.)))discard;}
  if(vK.y>uTop&&uMode>.5)discard;
  if(!gl_FrontFacing&&vM<11.5){gl_FragColor=vec4(vec3(.085,.09,.098)*(1.+.5*uDay),1.);return;}
  int m=int(vM+.5);vec2 uv=vU/uMet[m];vec4 t=texture(uCol,vec3(uv,float(m))),q=texture(uDet,vec3(uv,float(m)));vec3 N=normalize(vN),n=m==11?N:bump(vP,N,uv,(q.xy-.502)*2.);
  vec3 A=t.rgb*vC.rgb*vC.rgb,V=normalize(uEye-vP),up=vec3(0.,1.,0.),Ld=normalize(N+up*(N.y>-.5?.8:0.));float df=clamp(dot(n,Ld)/max(.25,dot(N,Ld)),.25,1.6);
  float metal=m==0?.45:m==5?.8:m==3?.12:0.,ro=q.z;vec3 L=vL*on*q.w,R=reflect(-V,n);float fr=pow(1.-max(0.,dot(n,V)),5.);vec3 F=mix(vec3(.04),A,metal);F+=(1.-F)*fr*(1.-ro)*.6;
  float env=.3+1.1*smoothstep(-.1,.85,R.y)+(1.-ro)*2.2*smoothstep(.93,.99,abs(R.y)*.6+.4*abs(sin(R.x*9.+vP.x*.7)));
  vec3 c=A*L*df*(1.-metal*.7)+F*L*env*(1.-ro*.75);c+=A*uDay*(.05+.07*max(0.,n.y)+.05*max(0.,dot(n,uSun)));float e=vC.a*2.6*max(.12,on);if(m==11&&vC.a>.35&&vC.a<.75){vec2 g=vU/.085;float ro_=floor(g.y),h=fract(sin(ro_*12.98+floor(vU.x*1.6)*78.2)*43758.5),w=max(fwidth(g.y),1e-3);float ln=step(fract(vU.x*1.6),.25+h*.7)*smoothstep(.3-w,.3+w,fract(g.y))*(1.-smoothstep(.8,3.,w));e*=mix(.3,1.15,mix(.45,ln,1.-smoothstep(.5,2.,w)));}c+=vC.rgb*vC.rgb*e;gl_FragColor=vec4(c,1.);}`;
const PIT_V = `uniform vec3 uMin,uMax;attribute float top;varying vec3 vP,vN;varying float vD;void main(){vec3 p=mix(uMin,uMax,position);if(position.y>.5)p.y=top;vP=p;vN=normal;vD=top-p.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`;
const PIT_F = `${COMMON}
varying vec3 vP,vN;varying float vD;
void main(){vec3 N=normalize(vN);vec2 w=abs(N.x)>.5?vP.zy:abs(N.z)>.5?vP.xy:vP.xz;float b=vD+sin(w.x*.07)*1.6+sin(w.x*.019+2.)*3.;
  float r=smoothstep(15.,19.,b),g=smoothstep(6.,8.,b)*(1.-r),s=1.-r-g;vec3 c=vec3(0.),n=vec3(0.);
  vec2 u=w/uMet[8];c+=texture(uCol,vec3(u,8.)).ggg*s*(vD<.7?vec3(.13,.11,.085):vec3(.25,.215,.175));n+=vec3(texture(uDet,vec3(u,8.)).xy-.5,1.)*s;
  u=w/uMet[13];c+=texture(uCol,vec3(u,13.)).ggg*g*vec3(.27,.255,.24);n+=vec3(texture(uDet,vec3(u,13.)).xy-.5,1.)*g;
  u=w/uMet[7];float band=.8+.2*sin(b*.55+sin(w.x*.05)*2.)*sin(b*.21);vec2 v=mat2(.8,.6,-.6,.8)*w/61.;vec3 k1=texture(uCol,vec3(u,7.)).ggg,k2=texture(uCol,vec3(v,7.)).ggg;c+=mix(k1,k2,.55)*(.55+.9*k2)*r*vec3(.25,.255,.26)*band;n+=vec3(mix(texture(uDet,vec3(u,7.)).xy,texture(uDet,vec3(v,7.)).xy,.6)-.5,1.)*r;
  vec3 q=bump(vP,N,w,n.xy*2.);float dk=mix(1.,.42,smoothstep(0.,110.,vD));gl_FragColor=vec4(c*uDay*dk*(.5+.3*q.y+1.3*max(0.,dot(q,uSun))),1.);}`;

export class Shelter {
  mode: Mode = 'off'; ready = 0; site!: SiteFrame; cx = 0; cz = 0; base = 0; readonly chunks: { c: Chunk; mesh: THREE.Mesh; level: number }[] = []; info = { 三角: 0, 绘制: 0, 生成毫秒: 0 };
  /** 相对避难所中心的镜头位置 */ readonly eye = new THREE.Vector3(1e9, 1e9, 1e9); inside = 0;
  private group = new THREE.Group(); private mount?: Mount; private mats: THREE.ShaderMaterial[] = []; private pit?: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private state: 'idle' | 'busy' | 'done' = 'idle';
  private box = [0, 0, 0, 0, 0, 0]; private sent = [1e9, 0, 0, 0, 0, 0]; private rim = [1e9, 0, 0, 0]; private open = 0; private dir = new THREE.Vector2(0, 1); private U: Record<string, { value: any }>;
  constructor(private w: World) {
    const blank = (srgb: boolean) => { const t = new THREE.DataArrayTexture(new Uint8Array(4 * LAYERS).fill(srgb ? 200 : 128), 1, 1, LAYERS); t.needsUpdate = true; return t; };
    this.U = { uCol: { value: blank(true) }, uDet: { value: blank(false) }, uMet: { value: SRC.map(s => s.metres) }, uEye: { value: this.eye }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uDay: { value: 0 }, uY: { value: LEVELS.map(l => l.y) }, uH: { value: CEIL }, uD: { value: STEP.map(() => WALK) }, uOn: { value: LEVELS.map(() => 1) }, uTop: { value: 1e5 }, uMode: { value: 0 }, uDir: { value: this.dir } };
    for (const wing of [0, 1]) this.mats.push(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...this.U, uWing: { value: wing } }, side: THREE.DoubleSide }));
    this.locate();
  }
  /** 位置一律取自坐标表 */
  locate() { const a = anchorAt('v404', this.w.chapter); if (!a) return; this.site = a.site; this.cx = a.x - ENTRY[0]; this.cz = a.z - ENTRY[1]; this.base = this.w.groundAt(a.site.key, a.x, a.z); this.mount?.move(this.cx, this.base, this.cz); }
  load() {
    if (this.state !== 'idle') return; this.state = 'busy'; const { w } = this, t0 = performance.now(); this.mount = w.mount(this.group, this.site.key, this.cx, this.base, this.cz, { radius: 900 }); this.group.userData.id = 'v404'; this.makePit();
    void (async () => { const files: Record<string, ArrayBuffer> = {}; await Promise.all(FILES.map(async f => { files[f] = (await w.assets.bytes(`assets/tex/${f}.webp`)).slice(0); })); const r = await w.jobs.run<{ colour: Uint8Array; detail: Uint8Array; size: number }>('vault:tex', { files }, { priority: 30, transfer: Object.values(files) });
      for (const [k, d, srgb] of [['uCol', r.colour, true], ['uDet', r.detail, false]] as const) w.jobs.upload(() => { const t = new THREE.DataArrayTexture(d as any, r.size, r.size, LAYERS); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; w.renderer.initTexture(t); this.U[k].value.dispose(); this.U[k].value = t; }); })().catch(e => console.error('避难所贴图加载失败', e));
    let left = LEVELS.length; for (const l of LEVELS) w.jobs.run<Chunk[]>('vault:404', { level: l.k }, { priority: 40 - l.k }).then(cs => { for (const c of cs) w.jobs.upload(() => this.add(c, l.k), 20 - c.lod); w.jobs.upload(() => { this.ready++; if (!--left) { this.state = 'done'; this.info.生成毫秒 = Math.round(performance.now() - t0); } }, 10); }).catch(e => console.error(`404 第 ${l.k} 层生成失败`, e));
  }
  private add(c: Chunk, level: number) {
    const g = new THREE.BufferGeometry(), at = (n: string, a: THREE.TypedArray, s: number, z = false) => g.setAttribute(n, new THREE.BufferAttribute(a, s, z)), y = LEVELS[level - 1].y; for (let i = 1; i < c.pos.length; i += 3) c.pos[i] += y; at('position', c.pos, 3); at('nor', c.nor, 4); at('uv', c.uv, 2); at('col', c.col, 4, true); at('lit', c.lit, 4, true); g.setIndex(new THREE.BufferAttribute(c.idx, 1)); c.centre[1] += y; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...c.centre), c.radius);
    const mesh = new THREE.Mesh(g, this.mats[WING.has(c.key.split('|')[1]) ? 1 : 0]); mesh.matrixAutoUpdate = false; mesh.raycast = () => {}; mesh.visible = false; this.group.add(mesh); this.chunks.push({ c, mesh, level }); this.info.三角 += c.idx.length / 3;
    const drop = function (this: THREE.BufferAttribute) { (this as any).array = new (this.array.constructor as any)(0); }; for (const a of [...Object.values(g.attributes), g.index!]) (a as THREE.BufferAttribute).onUpload(drop); // 传到显存后不在内存里留副本
  }
  private makePit() {
    const p: number[] = [], n: number[] = [], ix: number[] = [], N = 40; for (const [ax, az, bx, bz, nx, nz] of [[0, 0, 1, 0, 0, 1], [1, 1, 0, 1, 0, -1], [0, 1, 0, 0, 1, 0], [1, 0, 1, 1, -1, 0]]) for (let i = 0; i <= N; i++) { const k = p.length / 3, t = i / N, x = ax + (bx - ax) * t, z = az + (bz - az) * t; p.push(x, 0, z, x, 1, z); n.push(nx, 0, nz, nx, 0, nz); if (i < N) ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } { const k = p.length / 3; p.push(0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1); for (let i = 0; i < 4; i++) n.push(0, 1, 0); ix.push(k, k + 3, k + 2, k, k + 2, k + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('top', new THREE.BufferAttribute(new Float32Array(p.length / 3), 1)); g.setIndex(ix);
    this.pit = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: PIT_V, fragmentShader: PIT_F, uniforms: { ...this.U, uMin: { value: new THREE.Vector3() }, uMax: { value: new THREE.Vector3() } } })); this.pit.frustumCulled = false; this.pit.matrixAutoUpdate = false; this.pit.raycast = () => {}; this.group.add(this.pit);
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
    const on = this.mode !== 'off'; this.open = ease(this.open, on ? 1 : 0, dt, on ? 3 : 7); if (!on && this.open < .02) this.open = 0; const active = this.open > 0 || !!this.inside; this.mount!.visible = active; if (!active) { if (this.sent[0] < 1e8) { w.setCut(undefined); this.sent[0] = 1e9; this.box = [0, 0, 0, 0, 0, 0]; } this.info.绘制 = 0; return; }
    if (!this.inside && r > 4) { const a = Math.atan2(this.dir.y, this.dir.x), b = Math.atan2(eye.z, eye.x), d = b - a - Math.PI * 2 * Math.round((b - a) / Math.PI / 2), q = a + d * (1 - Math.exp(-dt * 6)); this.dir.set(Math.cos(q), Math.sin(q)); }
    const m = this.mode, single = typeof m === 'number', L = single ? LEVELS[m - 1] : undefined; U.uMode.value = this.inside ? 0 : single ? 2 : 1; U.uTop.value = L && !this.inside ? L.y + CEIL[L.k - 1] - .15 : 1e5; STEP.forEach((s, i) => { U.uD.value[i] = this.inside ? WALK : s; });
    LEVELS.forEach((l, i) => { U.uOn.value[i] = ease(U.uOn.value[i], w.chapter >= l.open ? 1 : .32, dt, 3); }); const f = this.site.basis(this.cx, this.cz), s = w.sun; U.uSun.value.set(s[0] * f[0] + s[1] * f[1] + s[2] * f[2], s[0] * f[3] + s[1] * f[4] + s[2] * f[5], s[0] * f[6] + s[1] * f[7] + s[2] * f[8]); U.uDay.value = this.inside ? 0 : Math.max(.05, Math.min(1, U.uSun.value.y * 3)) * this.open;
    this.cut(dt, L); let n = 0; const ql = { low: .5, medium: .75, high: 1, ultra: 1.6 }[w.quality]; const far = [1e9, 640 * ql, 330 * ql];
    for (const { c, mesh, level } of this.chunks) { const key = c.key.split('|')[1], out = key === 'tunN' || key === 'tunS' || key === 'shaft'; let v = this.inside ? level === this.inside : single ? level === m : true; if (v && out && !this.inside) v = key === 'shaft' && !single; if (v && c.when && (w.chapter < c.when[0] || w.chapter > c.when[1])) v = false; if (v && c.lod) v = Math.max(0, eye.distanceTo(mesh.geometry.boundingSphere!.center) - c.radius) < far[c.lod]; mesh.visible = v; if (v) n++; } this.info.绘制 = n + 1; this.pit!.visible = this.open > 0 && !this.inside;
  }
  /** 挖开的范围：罩住要看的楼层，并朝镜头一侧放宽，让斜上方的视线能到底 */
  private cut(dt: number, L?: (typeof LEVELS)[number]) {
    const h = L ? L.r + 12 : 94, east = !L || L.k === 3 ? 184 : L.k === 2 ? 90 : h, floor = L ? L.y - 8 : -128, E = Math.min(165, -floor * 1.25), d = this.dir, o = this.open, T = [-h - E * Math.max(0, -d.x), floor, -h - E * Math.max(0, -d.y), east + E * Math.max(0, d.x), 40, h + E * Math.max(0, d.y)], B = this.box, first = B[1] === 0;
    for (let i = 0; i < 6; i++) B[i] = first ? (i === 1 ? -1 : i === 4 ? 40 : T[i]) : ease(B[i], T[i], dt, 4); if (o < 1 && this.mode === 'off') B[1] = floor * o; if (B.every((v, i) => Math.abs(v - this.sent[i]) < .25)) return; this.sent = [...B];
    this.w.setCut({ siteKey: this.site.key, box: [B[0] + this.cx, B[1] + this.base, B[2] + this.cz, B[3] + this.cx, B[4] + this.base, B[5] + this.cz] }); const u = this.pit!.material.uniforms; u.uMin.value.set(B[0], B[1], B[2]); u.uMax.value.set(B[3], B[4], B[5]);
    if ([B[0], B[2], B[3], B[5]].some((v, i) => Math.abs(v - this.rim[i]) > 1.5)) { this.rim = [B[0], B[2], B[3], B[5]]; const a = this.pit!.geometry.getAttribute('position'), t = this.pit!.geometry.getAttribute('top') as THREE.BufferAttribute; for (let i = 1; i < a.count - 4; i += 2) { const y = this.w.groundAt(this.site.key, this.cx + B[0] + (B[3] - B[0]) * a.getX(i), this.cz + B[2] + (B[5] - B[2]) * a.getZ(i)) - this.base + .12; t.setX(i, y); t.setX(i - 1, y); } t.needsUpdate = true; }
  }
  dispose() { this.mount?.dispose(); for (const { mesh } of this.chunks) mesh.geometry.dispose(); this.w.setCut(undefined); }
}
