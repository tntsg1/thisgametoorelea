// 用线画的理想城：一栋楼一条竖线，楼顶一个点。鼠标划过时线会像琴弦一样被拨动，可以拖着转，点地标进对应的站。
// 全站共用同一座城：从首页点进某个集团，镜头接着飞过去，不会断开。
import type { World } from '../../../contracts/world.ts';
import type { CityLines } from '../../scenes/lixiang/lines.ts';
import { h } from '../../ui/dom.ts';
import { NET } from '../look.ts';
import { GL, eyeAt, look, mul, persp, rgb, type Eye } from './gl.ts';

export interface Mark { id: string; name: string; sub: string; x: number; z: number; h: number; go: string; from?: number; /** 点它时做什么；不写就进 go 那个站 */ act?: (e: MouseEvent) => void }
/** 首页上标出来的地标。坐标是城市自己的坐标，高度按那栋楼的楼顶 */
export const MARKS: Mark[] = [
  { id: 'council', name: '理事会', sub: '议案与投票', x: -769, z: 1179, h: 1010, go: '理事会' }, { id: 'duandian', name: '端点集团', sub: '你正在用它的网络', x: 1920, z: 269, h: 1142, go: '端点集团' },
  { id: 'kangmao', name: '康茂集团', sub: '仿生人和义体', x: 376, z: -2265, h: 1217, go: '康茂商城' }, { id: 'ideal', name: '理想集团', sub: '这座城的建造者', x: -394, z: 1893, h: 1300, go: '理想集团' },
  { id: 'yinyi', name: '银翼集团', sub: '飞行器', x: -2047, z: -424, h: 1250, go: '银翼集团' }, { id: 'changge', name: '长戈集团', sub: '军工', x: -1137, z: -1589, h: 1225, go: '长戈集团' },
  { id: 'stock', name: '交易所', sub: '今天的行情', x: 1852, z: 1136, h: 296, go: '交易所' }, { id: 'uni', name: '云间大学', sub: '公开课', x: 4228, z: -1221, h: 1226, go: '云间大学' },
  { id: 'skull', name: '骷髅工作室', sub: '游戏大厅', x: 1783, z: -6606, h: 462, go: '游戏大厅' }, { id: 'airport', name: '机场', sub: '今天的航班', x: -7441, z: 3659, h: 220, go: '机场' }, { id: 'ruyue', name: '如月集团', sub: '炸鸡和米粉', x: 3989, z: 752, h: 1064, go: '如月集团', from: 391 },
];
/** 别的站在城里的位置，拉远时才标。坐标是大概的，载入以后挪到最近的一栋楼顶上 */
const MORE: Mark[] = [
  { id: 'feed', name: '头条', sub: '每一年的人在谈什么', x: 1100, z: 2900, h: 700, go: '头条' }, { id: 'square', name: '广场', sub: '谁在和谁吵', x: 300, z: 1500, h: 300, go: '广场' }, { id: 'zhiyuan', name: '致远报', sub: '两百年的老报纸', x: -3300, z: 2100, h: 700, go: '致远报' }, { id: 'wiki', name: '百科', sub: '词条', x: -2900, z: -3300, h: 700, go: '百科' }, { id: 'live', name: '实况', sub: '城市机位', x: 1500, z: -4100, h: 700, go: '实况' },
  { id: 'food', name: '外卖', sub: '无人机送到窗台', x: 2601, z: -1623, h: 400, go: '外卖' }, { id: 'jobs', name: '招聘', sub: '城里城外的工作', x: 3500, z: -3500, h: 700, go: '招聘' }, { id: 'mail', name: '信箱', sub: '通知和回信', x: 5310, z: 3272, h: 420, go: '信箱' }, { id: 'citizen', name: '市民中心', sub: '访客证和账户', x: -1900, z: 3400, h: 600, go: '市民中心' },
  { id: 'fund', name: '众力', sub: '众筹和募捐', x: 2700, z: 3300, h: 600, go: '众力' }, { id: 'archive', name: '档案馆', sub: '到期解禁的文件', x: -4300, z: -900, h: 600, go: '档案馆' },
  { id: 'power', name: '势力', sub: '来历、评分和排名', x: -1700, z: -3000, h: 700, go: '势力' }, { id: 'codex', name: '图鉴', sub: '物品和生物', x: 3300, z: 2100, h: 600, go: '图鉴' }, { id: 'people', name: '人物', sub: '档案和关系', x: -3000, z: 700, h: 600, go: '人物' }, { id: 'annals', name: '编年', sub: '大事和年表', x: 4300, z: 300, h: 600, go: '编年' },
];
export const SITES3 = (ch: number): Mark[] => [...MARKS, ...MORE].filter(m => (m.from ?? 0) <= ch);
export interface Look { t: [number, number, number]; dist: number; yaw: number; pitch: number; /** 每秒自己转多少弧度 */ spin?: number; /** 只标这几处；不写就全标 */ marks?: string[]; /** 突出的一栋 */ focus?: string; /** 换成另外一批标记 */ own?: Mark[]; /** 视角（弧度） */ fov?: number; /** 画面整体往右移多少（占半个宽度的几成），左边留给别的东西 */ shift?: number; /** 镜头转到 yaw 指定的方向，不写就保持原来的方向 */ turn?: boolean; /** 无人机从这几处出发 */ feed?: [number, number, number][]; /** 跟着一架送货的无人机：从 a 到 b，at 是出发时刻（毫秒），eta 是秒 */ order?: { a: [number, number, number]; b: [number, number, number]; at: number; eta: number; done(): void } }
/** 和地图镜头一样的角度 */
export const same = (s: { xz?: [number, number]; y?: number; dist: number; tilt: number; heading: number }): Look => ({ t: [s.xz![0], s.y ?? 0, s.xz![1]], dist: Math.max(1100, s.dist), yaw: -s.heading * Math.PI / 180, pitch: (90 - s.tilt) * Math.PI / 180, fov: 50 * Math.PI / 180, turn: true, spin: 0 });
export const HOME: Look = { t: [0, 2250, 0], dist: 14800, yaw: .62, pitch: .27, spin: .012 };
/** 对着一处地标的机位 */
export const near = (id: string, dist = 4200): Look => { const m = [...MARKS, ...MORE].find(q => q.id === id)!; return { t: [m.x, m.h * .56, m.z], dist, yaw: Math.atan2(m.x, m.z) + .35, pitch: .2, spin: .03, marks: [id], focus: id }; };

const SEG = 6, IMP = 10, ARC = 40, FAR = 90000;
const COM = /* glsl */`uniform mat4 uVP;uniform vec2 uPx;uniform float uT,uGrow,uR;uniform vec4 uPtr,uImp[${IMP}];uniform vec3 uPaper,uLine,uTone,uHot;uniform vec2 uFog;`;
const BEND = /* glsl */`float hash(float n){return fract(sin(n*91.7)*4375.5);}
float grown(vec2 b){return smoothstep(0.,1.,clamp((uGrow*2.1-length(b)/14000.)*1.5,0.,1.));}
/** 一条线在 u 处弯到哪里。hot 是被碰到的程度 */
vec3 bend(vec2 b,float H,float u,out float hot){vec2 o=vec2(sin(uT*.7+b.x*.0009),cos(uT*.6+b.y*.0011))*H*.010;hot=0.;float up=0.;vec2 d=b-uPtr.xy;float r=length(d),f=exp(-r*r/(uPtr.w*uPtr.w))*uPtr.z;o+=d/max(r,1.)*f*H*.42;hot+=f;up+=f*.42;
 for(int i=0;i<${IMP};i++){vec4 q=uImp[i];if(q.w<=0.)continue;vec2 e=b-q.xy;float L=length(e),s=uT-q.z-L/5600.;if(s<=0.)continue;float a=q.w*exp(-L/4600.)*exp(-s*2.1);o+=e/max(L,1.)*a*sin(s*19.)*H*.30;hot+=a*exp(-s*2.4)*1.3;up+=a*.5*exp(-s*3.);}
 hot=min(hot,1.);float g=grown(b);return vec3(b.x+o.x*u*u,H*(1.+up)*g*u,b.y+o.y*u*u);}`;
const LINE_VS = COM + BEND + /* glsl */`layout(location=0) in vec4 a;out vec3 vC;out float vA;
void main(){float u=float(gl_VertexID>>1)/${SEG}.,sd=float(gl_VertexID&1)*2.-1.,h0,h1;vec3 p=bend(a.xy,a.z,u,h0),q=bend(a.xy,a.z,u+.05,h1);vec4 c=uVP*vec4(p,1.),e=uVP*vec4(q,1.);vec2 dir=(e.xy/e.w-c.xy/c.w)/uPx;dir=length(dir)<1e-4?vec2(0.,1.):normalize(dir);
 float w=clamp(9500./c.w,.55,2.2)*uR*(1.+h0*1.1),fog=smoothstep(uFog.x,uFog.y,c.w);c.xy+=vec2(-dir.y,dir.x)*sd*w*uPx*c.w*.5;gl_Position=c;
 float run=step(.955,a.w)*smoothstep(.16,0.,abs(u-fract(uT*(.22+.3*hash(a.w))+a.w*97.)));vec3 k=mix(uLine,uTone,.10+.55*u*u*fract(a.w*13.));k=mix(k,uHot,max(h0*smoothstep(.0,.5,u+h0*.5),run));vC=mix(k,uPaper,fog*(1.-h0*.6));}`;
const FLAT_FS = 'in vec3 vC;in float vA;out vec4 o;void main(){o=vec4(vC,1.);}';
const DOT_VS = COM + BEND + /* glsl */`layout(location=0) in vec4 a;out vec3 vC;out float vA;
void main(){float h0;vec3 p=bend(a.xy,a.z,1.,h0);vec4 c=uVP*vec4(p,1.);float fog=smoothstep(uFog.x,uFog.y,c.w);gl_Position=c;float s=fract(a.w*13.);gl_PointSize=uR*clamp((15000.+26000.*step(.86,s))/c.w,1.2,5.5)*(1.+h0*1.1)+1.;vC=mix(mix(mix(uTone,uHot,step(.62,s)),uHot,h0),uPaper,fog*.92);}`;
const DOT_FS = 'in vec3 vC;in float vA;out vec4 o;void main(){vec2 d=gl_PointCoord*2.-1.;if(dot(d,d)>1.)discard;o=vec4(vC,1.);}';
/** 地面上的线：靠近鼠标的一段变蓝，海面的线被水波推着起伏 */
const FLOOR_VS = COM + /* glsl */`layout(location=0) in vec3 a;out vec3 vC;out float vA;void main(){float y=0.,hot=exp(-dot(a.xy-uPtr.xy,a.xy-uPtr.xy)/(uPtr.w*uPtr.w*1.6))*uPtr.z;for(int i=0;i<${IMP};i++){vec4 q=uImp[i];if(q.w<=0.)continue;float L=length(a.xy-q.xy),s=uT-q.z-L/5600.;if(s>0.){float k=q.w*exp(-L/5200.)*exp(-s*2.);y+=k*sin(s*15.)*170.;hot+=k*exp(-s*2.);}}vec4 c=uVP*vec4(a.x,y+sin(uT*.8+a.x*.0012+a.y*.0017)*(a.z<.35?26.:0.),a.y,1.);gl_Position=c;float g=smoothstep(0.,1.,clamp((uGrow*2.4-length(a.xy)/16000.)*2.,0.,1.));vC=mix(uPaper,mix(uLine,uHot,min(1.,hot)*.9),min(1.,(a.z+hot*.5)*g)*(1.-smoothstep(uFog.x,uFog.y*1.15,c.w)));}`;
/** 实物的轮廓线：殖民舰和几座总部。被指到的那一段高度亮起来 */
const BODY_VS = COM + /* glsl */`uniform vec4 uAt;uniform vec3 uInk;layout(location=0) in vec4 a;out vec3 vC;out float vA;void main(){vec3 p=a.xyz+vec3(uAt.x,0.,uAt.y);float g=clamp(uGrow*1.5-.25,0.,1.);p.y*=g;vec4 c=uVP*vec4(p,1.);c.z-=c.w*2e-5;gl_Position=c;float b=uAt.w>=0.?exp(-pow((a.y-uAt.w)/190.,2.)):0.;float hot=max(b,uAt.z);vC=mix(mix(uPaper,mix(uInk,uHot,hot),mix(.26+.62*a.w,1.,hot)),uPaper,smoothstep(uFog.x,uFog.y,c.w)*.7);}`;
const HULL_VS = COM + 'uniform vec4 uAt;layout(location=0) in vec3 a;out vec3 vC;out float vA;void main(){vec3 p=a+vec3(uAt.x,0.,uAt.y);p.y*=clamp(uGrow*1.5-.25,0.,1.);gl_Position=uVP*vec4(p,1.);vC=uPaper;}';
/** 飞在楼和楼之间的一段段线：头上一个点，后面拖着它自己走过的路 */
const ARC_VS = COM + /* glsl */`uniform float uDot;layout(location=0) in vec4 a;layout(location=1) in vec4 b;out vec3 vC;out float vA;vec3 at(float k){vec3 A=vec3(a.x,a.z,a.y),B=vec3(b.x,b.z,b.y),p=mix(A,B,k);p.y+=length(B.xz-A.xz)*(b.w<0.?.07:.34)*4.*k*(1.-k);return p;}
void main(){float t=(uT-a.w)/abs(b.w),hd=clamp(t*1.35,0.,1.),tl=clamp(t*1.35-.35,0.,1.);if(uDot>.5){vec4 c=uVP*vec4(at(hd),1.);gl_Position=t<0.||tl>=1.?vec4(2.,2.,2.,1.):c;gl_PointSize=uR*clamp(46000./c.w,3.,7.);vC=uHot;return;}
 float u=mix(tl,hd,float(gl_VertexID>>1)/${ARC}.),sd=float(gl_VertexID&1)*2.-1.;vec4 c=uVP*vec4(at(u),1.),e=uVP*vec4(at(u+.01),1.);vec2 d=normalize((e.xy/e.w-c.xy/c.w)/uPx+1e-6);c.xy+=vec2(-d.y,d.x)*sd*1.25*uR*uPx*c.w*.5;gl_Position=t<0.?vec4(2.,2.,2.,1.):c;vC=uHot;}`;

type Buf = { v: WebGLVertexArrayObject; b: WebGLBuffer; n: number };
const ease = (a: number, b: number, k: number) => a + (b - a) * k;
export class City {
  readonly gl = new GL(); private t = 0; private grow = 0; private towers?: Buf; private floor?: Buf; private ship?: Buf; private hull?: Buf; private arcs: Buf; private arc = new Float32Array(ARC * 8); private next = 0; private slot = 0;
  private bodies = new Map<string, { l: Buf; h: Buf }>(); private imp = new Float32Array(IMP * 4); private ii = 0; private eye: Eye = { t: [...HOME.t], dist: HOME.dist * 1.5, yaw: HOME.yaw - .9, pitch: .62 }; private want: Look = HOME; private vy = 0; private vp = 0; private push = 0;
  private ptr = { x: -1, y: -1, on: false, wx: 0, wz: 0, k: 0, lx: 0, lz: 0, ship: -1, down: false, moved: 0 }; private host?: HTMLElement; private labels: { m: Mark; el: HTMLElement; lead: HTMLElement; up: number; x: number; w: number }[] = []; private pick = ''; private lift = new Set<string>(); private night = 0; private stop?: () => void; scroll = 0; started = false;
  constructor(private world: World, private go: (url: string, at?: [number, number]) => void) { this.arcs = this.gl.vao(this.arc, 8, [[0, 4, 0], [1, 4, 4]], 1); this.gl.el.className = 'citygl'; }
  private async load() { if (this.started) return; this.started = true; try { const [q] = await Promise.all([this.world.jobs.run<CityLines>('scenes:lixianglines', 0, { priority: 9 }), this.gl.warm([['hull', HULL_VS, FLAT_FS], ['body', BODY_VS, FLAT_FS], ['floor', FLOOR_VS, FLAT_FS], ['line', LINE_VS, FLAT_FS], ['dot', DOT_VS, DOT_FS], ['arc', ARC_VS, FLAT_FS], ['arcdot', ARC_VS, DOT_FS]])]); for (const m of MORE) { let bd = 1e12, k = 0; for (let i = 0; i < q.t.length; i += 4) { const d = (q.t[i] - m.x) ** 2 + (q.t[i + 1] - m.z) ** 2 - q.t[i + 2] * 160; if (d < bd) { bd = d; k = i; } } m.x = q.t[k]; m.z = q.t[k + 1]; m.h = q.t[k + 2]; } this.towers = this.gl.vao(q.t, 4, [[0, 4, 0]], 1); this.floor = this.gl.vao(q.g, 3, [[0, 3, 0]]); this.ship = this.gl.vao(q.s, 4, [[0, 4, 0]]); this.hull = this.gl.vao(q.h, 3, [[0, 3, 0]]); } catch (e) { this.started = false; console.error('端点云的城', e); } }
  /** 一座总部的真实轮廓：第一次要用时才算 */
  private async body(id: string) { if (this.bodies.has(id) || this.asked.has(id)) return; this.asked.add(id); const q = await this.world.jobs.run<{ l: Float32Array; h: Float32Array } | undefined>('scenes:lixiangoutline', id, { priority: 8 }).catch(() => undefined); if (q) this.bodies.set(id, { l: this.gl.vao(q.l, 4, [[0, 4, 0]]), h: this.gl.vao(q.h, 3, [[0, 3, 0]]) }); }
  private asked = new Set<string>();
  /** 放进一页里。城市和镜头接着上一页的状态 */
  mount(host: HTMLElement, v: Look, ch: number) {
    void this.load().then(() => { for (const id of v.focus ? [v.focus] : ['council', 'duandian', 'kangmao', 'ideal', 'yinyi', 'changge', 'stock', 'uni', 'ruyue', 'skull']) void this.body(id); }); this.unmount(); this.host = host; this.want = v; this.scroll = 0; host.append(this.gl.el); this.box = h('div', { class: 'mks' }); host.append(this.box); this.ch = ch; this.set(v);
    const p = this.ptr, at = (e: PointerEvent) => { const b = host.getBoundingClientRect(); p.x = e.clientX - b.left; p.y = e.clientY - b.top; };
    const move = (e: PointerEvent) => { const x0 = p.x, y0 = p.y; at(e); p.on = true; if (p.down) { const dx = p.x - x0, dy = p.y - y0; p.moved += Math.abs(dx) + Math.abs(dy); this.vy = -dx * .0042 * 60; this.vp = dy * .0026 * 60; this.eye.yaw -= dx * .0042; this.push = Math.max(-.22, Math.min(.75, this.push + dy * .0026)); } };
    const down = (e: PointerEvent) => { if (e.button || (e.target as HTMLElement).closest('a,button,input,form')) return; at(e); p.down = true; p.moved = 0; this.vy = this.vp = 0; host.setPointerCapture(e.pointerId); }, up = () => { if (p.down && p.moved < 5) this.hit(p.wx, p.wz, 1.5); p.down = false; }, out = () => { p.on = false; };
    host.addEventListener('pointermove', move); host.addEventListener('pointerdown', down); host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up); host.addEventListener('pointerleave', out);
    this.stop = () => { host.removeEventListener('pointermove', move); host.removeEventListener('pointerdown', down); host.removeEventListener('pointerup', up); host.removeEventListener('pointercancel', up); host.removeEventListener('pointerleave', out); this.box?.remove(); this.box = undefined; };
  }
  private box?: HTMLElement; private ch = 1;
  /** 不换页，只换镜头、标记和跟着飞的那架无人机 */
  set(v: Look) {
    const box = this.box, ch = this.ch; this.want = v; this.pick = ''; if (!box) return; box.replaceChildren(); const seen = v.own ?? MARKS.filter(m => (m.from ?? 0) <= ch && (!v.marks || v.marks.includes(m.id))); if (v.order) { const o = v.order, k = this.t - (Date.now() - o.at) / 1000; /* 时长写成负数：贴着楼顶飞 */ this.arc.set([...o.a, k, ...o.b, -o.eta * 1.35], this.slot * 8); this.slot = (this.slot + 1) % ARC; const g = this.gl.g; g.bindBuffer(g.ARRAY_BUFFER, this.arcs.b); g.bufferSubData(g.ARRAY_BUFFER, 0, this.arc); this.told = false; }
    this.labels = v.focus ? [] : seen.map(m => { const lead = h('i'), el = h('a', { class: 'mk lk', href: 'javascript:void 0', onclick: (e: MouseEvent) => { e.preventDefault(); m.act ? m.act(e) : this.enter(m, e); } }, lead, h('span', null, h('b', null, m.name), h('small', null, m.sub))); el.addEventListener('pointerenter', () => { this.pick = m.id; this.hit(m.x, m.z, .5); }); el.addEventListener('pointerleave', () => { if (this.pick === m.id) this.pick = ''; }); box.append(el); return { m, el, lead, up: 40, x: 0, w: 0 }; });
  }
  /** 换页时调用：旧页上留一张静止的画面，画布本身拿走 */
  unmount() { if (!this.host) return; this.stop?.(); if (this.gl.el.parentElement === this.host) { const c = h('canvas', { class: 'citygl' }); c.width = this.gl.el.width; c.height = this.gl.el.height; this.draw(); c.getContext('2d')!.drawImage(this.gl.el, 0, 0); this.gl.el.replaceWith(c); } this.host = undefined; this.labels = []; this.ptr.on = this.ptr.down = false; this.pick = ''; }
  get mounted() { return this.host; } private told = false;
  /** 镜头改看另一处，页面不动 */ view(v: Look) { this.want = v; }
  /** 指到某个标记 */ point3(id: string) { this.pick = id; const m = this.labels.find(l => l.m.id === id)?.m; if (m) this.hit(m.x, m.z, .5); }
  /** 镜头停在 v 时，某一点会落在画面的哪里 */ where(v: Look, x: number, y: number, z: number, w: number, h: number): [number, number] { const m = mul(persp(v.fov ?? .52, w / h, 200, FAR), look({ t: v.t, dist: v.dist, yaw: this.eye.yaw, pitch: v.pitch }).m), k = m[3] * x + m[7] * y + m[11] * z + m[15]; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / k * .5 + .5) * w, (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / k * .5) * h]; }
  private enter(m: Mark, e: MouseEvent) { this.hit(m.x, m.z, 1.6); this.want = { ...near(m.id, 2600), focus: undefined }; this.go(m.go, [e.clientX, e.clientY]); }
  /** 在地面某一点敲一下，波从那里传出去 */
  hit(x: number, z: number, k: number) { this.imp.set([x, z, this.t, k], this.ii * 4); this.ii = (this.ii + 1) % IMP; }
  /** 搜索框里每敲一个字，城里就有一处响应；名字对得上的地标亮起来 */
  type(s: string) { this.lift = new Set(s ? MARKS.filter(m => m.name.includes(s) || m.go.includes(s) || m.sub.includes(s)).map(m => m.id) : []); let a = 7; for (const c of s) a = Math.imul(a ^ c.charCodeAt(0), 16777619); const L = [...this.lift]; if (L.length) for (const id of L) { const m = MARKS.find(q => q.id === id)!; this.hit(m.x, m.z, 1.1); } else { const w = (a >>> 0) % 628 / 100, r = 900 + (a >>> 10) % 5200; this.hit(Math.cos(w) * r, Math.sin(w) * r, .9); } }
  /** 依次连起几处地标，一段接着一段 */
  thread(L: Mark[]) { L.slice(1).forEach((m, i) => { const a = L[i]; this.send([a.x, a.z, a.h], [m.x, m.z, m.h], 1.1, i * .5); }); }
  /** 从一处地标发一条线到另一处 */
  private send(a: [number, number, number], b: [number, number, number], dur: number, wait = 0) { const L = Math.hypot(a[0] - b[0], a[1] - b[1]); this.arc.set([a[0], a[1], a[2], this.t + wait, b[0], b[1], b[2], dur * (.6 + L / 9000)], this.slot * 8); this.slot = (this.slot + 1) % ARC; const g = this.gl.g; g.bindBuffer(g.ARRAY_BUFFER, this.arcs.b); g.bufferSubData(g.ARRAY_BUFFER, 0, this.arc); }
  frame(dt: number) {
    if (!this.host || this.gl.lost) return; dt = Math.min(dt, .05); this.t += dt; if (this.towers) this.grow = Math.min(1, this.grow + dt / 1.7); if (this.scroll > 1.05) return; const e = this.eye, v = this.want, p = this.ptr, k = 1 - Math.exp(-dt * 2.6), hr = this.world.hour + (123.3 - 109.6) / 15, n = hr % 24 < 6 || hr % 24 > 18.6 ? 1 : 0; this.night = ease(this.night, n, this.grow < .1 ? 1 : 1 - Math.exp(-dt * 3)); this.host.classList.toggle('dark', this.night > .5);
    if (v.order) { const o = v.order, u = Math.max(0, Math.min(1, (Date.now() - o.at) / 1000 / o.eta)), y = o.a[2] + (o.b[2] - o.a[2]) * u + Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]) * .28 * u * (1 - u); v.t[0] = o.a[0] + (o.b[0] - o.a[0]) * u; v.t[1] = y; v.t[2] = o.a[1] + (o.b[1] - o.a[1]) * u; if (v.own?.[0]) { v.own[0].x = v.t[0]; v.own[0].z = v.t[2]; v.own[0].h = y; } if (u >= 1 && !this.told) { this.told = true; this.hit(o.b[0], o.b[1], 1.6); o.done(); } }
    // 镜头：目标点和距离慢慢跟过去，方位角自己转，拖动时有惯性
    for (let i = 0; i < 3; i++) e.t[i] = ease(e.t[i], v.t[i], k); e.dist = ease(e.dist, v.dist * (1 + this.scroll * .35), k); if (v.focus || !p.down) { if (!p.down) { e.yaw += this.vy * dt; this.push += this.vp * dt * .5; this.vy *= Math.exp(-dt * 2.4); this.vp *= Math.exp(-dt * 4); this.push = Math.max(-.22, Math.min(.75, this.push * Math.exp(-dt * .25))); if (Math.abs(this.vy) < .05) e.yaw += (v.spin ?? 0) * dt; } }
    this.fov = ease(this.fov, v.fov ?? .52, k); if ((v.focus || v.turn) && this.turned !== v) { this.turned = v; let d = (v.yaw - e.yaw) % 6.28319; if (d > Math.PI) d -= 6.28319; if (d < -Math.PI) d += 6.28319; this.yawTo = e.yaw + d; } if ((v.focus || v.turn) && this.yawTo !== undefined && !p.down) { const d = this.yawTo - e.yaw; e.yaw += d * k; if (Math.abs(d) < .02) this.yawTo = undefined; } e.pitch = ease(e.pitch, Math.max(.05, Math.min(1.35, v.pitch + this.push + this.scroll * .55)), k * 1.6);
    if (this.t > this.next && this.towers) { this.next = this.t + .16 + Math.random() * .4; const f = v.feed ? true : Math.random() < .45, A = v.feed ? (q => ({ x: q[0], z: q[1], h: q[2] }))(v.feed[Math.floor(Math.random() * v.feed.length)]) : MARKS[Math.floor(Math.random() * 7)], w = Math.random() * 6.28, r = 1500 + Math.random() * 8500, q: [number, number, number] = [Math.cos(w) * r, Math.sin(w) * r, 420], a: [number, number, number] = [A.x, A.z, A.h]; if (f) this.send(a, q, 1.3); else this.send(q, a, 1.3); }
    this.gl.fit(); this.point(dt); this.draw(); this.place(dt);
  }
  private turned?: Look; private yawTo?: number; private cam = look({ t: [0, 0, 0], dist: 1, yaw: 0, pitch: 0 }); private vpm = new Float32Array(16); private fov = .52; private sh = 0;
  /** 鼠标落在城里哪一点；划得快就拨动那里的线 */
  private point(dt: number) {
    const { gl, ptr: p } = this, tx = Math.tan(this.fov / 2); this.cam = look(this.eye); this.sh = ease(this.sh, this.want.shift ?? 0, Math.abs(this.sh - (this.want.shift ?? 0)) < .002 ? 1 : 1 - Math.exp(-dt * 6)); const P = persp(this.fov, gl.w / Math.max(1, gl.h), Math.max(4, Math.min(200, this.eye.dist * .06)), FAR); P[8] = -this.sh; this.vpm = mul(P, this.cam.m) as Float32Array<ArrayBuffer>; p.k = ease(p.k, p.on && !p.down ? 1 : 0, 1 - Math.exp(-dt * 7)); if (!p.on) { p.ship = -1; return; }
    const x = (p.x / gl.w * 2 - 1 - this.sh) * tx * gl.w / gl.h, y = (1 - p.y / gl.h * 2) * tx, { R, U, B, p: o } = this.cam, d = [0, 1, 2].map(i => R[i] * x + U[i] * y - B[i]), s = d[1] < -.004 ? (260 - o[1]) / d[1] : 1e9; if (s < 60000) { p.wx = o[0] + d[0] * s; p.wz = o[2] + d[2] * s; }
    const v = Math.hypot(p.wx - p.lx, p.wz - p.lz); if (v > 420 && s < 60000) { this.hit(p.wx, p.wz, Math.min(.55, v / 4200)); p.lx = p.wx; p.lz = p.wz; }
    const q = d[0] * d[0] + d[2] * d[2], c = -(o[0] * d[0] + o[2] * d[2]) / q, D = Math.hypot(o[0] + d[0] * c, o[2] + d[2] * c), Y = o[1] + d[1] * c; p.ship = D < 620 && Y > 0 && Y < 6000 ? Y : -1;
  }
  private draw() {
    const { gl, ptr: p } = this, g = gl.g; if (!this.towers || !this.floor || !this.ship || !this.hull) { g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); return; } const n = this.night, mx = (a: string, b: string) => { const x = rgb(a), y = rgb(b); return x.map((v, i) => v + (y[i] - v) * n) as [number, number, number]; }, paper = mx(NET.paper, NET.night), line = mx(NET.wire, NET.wireN), tone = mx(NET.grey, NET.wireT), hot = mx(NET.blue, NET.paper), ink = mx(NET.ink, NET.pale), D = this.eye.dist;
    g.viewport(0, 0, gl.el.width, gl.el.height); g.clearColor(paper[0], paper[1], paper[2], 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.enable(g.DEPTH_TEST); g.disable(g.BLEND);
    const use = (name: string, vs: string, fs: string) => { const q = gl.prog(name, vs, fs), u = q.u; g.useProgram(q.p); g.uniformMatrix4fv(u.uVP, false, this.vpm); g.uniform2f(u.uPx, 2 / gl.el.width, 2 / gl.el.height); g.uniform1f(u.uT, this.t); g.uniform1f(u.uGrow, this.grow); g.uniform1f(u.uR, gl.r); g.uniform4f(u.uPtr, p.wx, p.wz, p.k * .95, 520 + D * .028); g.uniform4fv(u.uImp, this.imp); g.uniform3fv(u.uPaper, paper); g.uniform3fv(u.uLine, line); g.uniform3fv(u.uTone, tone); g.uniform3fv(u.uHot, hot); g.uniform2f(u.uFog, Math.max(1900, D * .72), Math.max(5200, D * 1.95)); return u; };
    let u = use('hull', HULL_VS, FLAT_FS); g.uniform4f(u.uAt, 0, 0, 0, 0); g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(1, 2); g.bindVertexArray(this.hull.v); g.drawArrays(g.TRIANGLES, 0, this.hull.n); for (const b of this.bodies.values()) { g.bindVertexArray(b.h.v); g.drawArrays(g.TRIANGLES, 0, b.h.n); } g.disable(g.POLYGON_OFFSET_FILL);
    u = use('body', BODY_VS, FLAT_FS); g.uniform3fv(u.uInk, ink); g.uniform4f(u.uAt, 0, 0, 0, p.ship); g.bindVertexArray(this.ship.v); g.drawArrays(g.LINES, 0, this.ship.n); for (const [id, b] of this.bodies) { g.uniform4f(u.uAt, 0, 0, this.pick === id || this.lift.has(id) || this.want.focus === id ? 1 : 0, -1); g.bindVertexArray(b.l.v); g.drawArrays(g.LINES, 0, b.l.n); }
    use('floor', FLOOR_VS, FLAT_FS); g.bindVertexArray(this.floor.v); g.drawArrays(g.LINES, 0, this.floor.n);
    use('line', LINE_VS, FLAT_FS); g.bindVertexArray(this.towers.v); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, SEG * 2 + 2, this.towers.n); use('dot', DOT_VS, DOT_FS); g.drawArraysInstanced(g.POINTS, 0, 1, this.towers.n);
    u = use('arc', ARC_VS, FLAT_FS); g.uniform1f(u.uDot, 0); g.bindVertexArray(this.arcs.v); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, ARC * 2 + 2, ARC); u = use('arcdot', ARC_VS, DOT_FS); g.uniform1f(u.uDot, 1); g.drawArraysInstanced(g.POINTS, 0, 1, ARC); g.bindVertexArray(null);
  }
  /** 一个点在画面上的位置 */
  screen(x: number, y: number, z: number): [number, number, number] { const m = this.vpm, w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5) * this.gl.w, (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5) * this.gl.h, w]; }
  /** 标签：从楼顶引一条线上去。左右挨得近的错开高度 */
  private place(dt: number) {
    const L = this.labels; if (!L.length) return; const q = L.map(l => ({ l, s: this.screen(l.m.x, l.m.h * Math.min(1, this.grow * 1.3), l.m.z) })).sort((a, b) => a.s[2] - b.s[2]), put: [number, number, number, number][] = [], o = eyeAt(this.eye);
    for (const { l, s } of q) {
      if (!l.w) l.w = l.el.lastElementChild!.getBoundingClientRect().width + 14; const ship = Math.hypot(o[0], o[2]), behind = (l.m.x * o[0] + l.m.z * o[2]) / ship < -200 && Math.abs(l.m.x * o[2] - l.m.z * o[0]) / ship < 640, off = s[2] <= 0 || s[0] < 8 + this.sh * this.gl.w || s[0] + l.w > this.gl.w || s[1] < 60 || s[1] > this.gl.h - 6 || behind || this.grow < .75;
      let up = 26; for (let i = 0; i < 14 && put.some(r => s[0] < r[0] + r[2] && s[0] + l.w > r[0] && s[1] - up - 34 < r[1] + r[3] && s[1] - up + 4 > r[1]); i++) up += 13; const top = s[1] - up; if (!off) put.push([s[0] - 3, top - 34, l.w + 6, 38]); l.up = l.up ? ease(l.up, up, 1 - Math.exp(-dt * 5)) : up; l.el.style.transform = `translate(${s[0].toFixed(1)}px,${s[1].toFixed(1)}px)`; l.lead.style.height = l.up.toFixed(1) + 'px'; (l.el.lastElementChild as HTMLElement).style.bottom = (l.up - 6).toFixed(1) + 'px'; l.el.classList.toggle('off', off); l.el.classList.toggle('hot', this.pick === l.m.id || this.lift.has(l.m.id));
    }
  }
}
