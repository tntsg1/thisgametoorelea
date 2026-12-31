// 走到跟前才看得见的精细模型：大象馆、五间店、家具生产线。只在战前（第 −2 章），镜头靠近时才读文件，走远后全部释放。
// 模型、贴图和烘焙好的光照在 assets/bake/fine/，由 assets_src/fine 里的脚本生成。
import * as THREE from 'three';
import type { Mount, World } from '../../../contracts/world.ts';
import { EGG_O, fineBay } from '../city/sites/qingquan/east/plan.ts';
import { gOld } from '../city/sites/qingquan/old/kit.ts';
import { type Skin, type Tex, elephant, glass, goods, pond } from './mat.ts';
import { type Pack, readPack } from './pack.ts';

const SITE = 'qingquan:', { hypot } = Math;
/** 多近开始读文件、多远释放（米） */ const NEAR = 700, FAR = 1100;
/** 大象馆在巨蛋里的位置，和 east/zoo.ts 的第一座展厅同一处 */ const PEN: [number, number] = [EGG_O[0] + Math.cos(Math.PI / 8) * 72 * .63, EGG_O[1] + Math.sin(Math.PI / 8) * 60 * .63];
interface Part { x: number; z: number; load(): Promise<void>; near(d: number, p: number[], dt: number): void; drop(): void; state: 0 | 1 | 2 }

/** 贴图数组是大家共用的，第一处用到时读，全部走远后释放 */
class Shelf {
  private p?: Promise<Tex | undefined>; private own: THREE.Texture[] = []; bytes = 0; private users = 0;
  constructor(private w: World) {}
  async arrays(files: string[], size: number, kind: 'color' | 'data') { const q = await this.w.baked(files, { size, kind }); if (q) { this.own.push(q.tex); this.bytes += q.bytes; } return q?.tex; }
  get(): Promise<Tex | undefined> { this.users++; return this.p ??= (async () => { const d = await this.w.assets.json<{ a: string[]; b: string[]; avg: Record<string, number[]> }>('assets/bake/fine/tex.json'); if (!d) return; const f = (l: string[], s: string) => l.map(k => d.avg[k] ? `fine/t_${k}_${s}.bin` : ''); const [a, an, b, bn] = await Promise.all([this.arrays(f(d.a, 'c'), 1024, 'color'), this.arrays(f(d.a, 'n'), 1024, 'data'), this.arrays(f(d.b, 'c'), 512, 'color'), this.arrays(f(d.b, 'n'), 512, 'data')]); return a && an && b && bn ? { a, an, b, bn } : undefined; })(); }
  put() { if (--this.users > 0) return; this.users = 0; this.p = undefined; for (const t of this.own) t.dispose(); this.own = []; this.bytes = 0; }
}

export class Fine {
  private shelf: Shelf; private parts: Part[]; private on: boolean; bytes = 0; tris = 0;
  constructor(private w: World) { this.shelf = new Shelf(w); this.on = w.chapter === -2; this.parts = [this.pen(), this.shops()]; }
  /** 上传、编译着色器、再挂上去：中间不会空一下，也不会卡一下 */
  private async show(o: THREE.Object3D, x: number, y: number, z: number, radius: number, castShadow = true): Promise<Mount> { const g: (THREE.BufferGeometry)[] = []; o.traverse(c => { const q = (c as THREE.Mesh).geometry; if (q) g.push(q); }); await this.w.send([...new Set(g)]); await this.w.warm(o); return this.w.mount(o, SITE, x, y, z, { radius, castShadow }); }
  private pen(): Part {
    const w = this.w, y = gOld(EGG_O[0], EGG_O[1]) + .36, mounts: Mount[] = [], beasts: { skin: Skin; lods: THREE.Mesh[]; hair: THREE.Mesh; x: number; z: number }[] = [], T = { value: 0 }; let packs: Pack[] = [], mats: THREE.Material[] = [], alive = false; const self: Part = { x: PEN[0], z: PEN[1], state: 0,
      load: async () => {
        alive = true; const [t, pen, el, c, n] = await Promise.all([this.shelf.get(), readPack(w.assets, 'pen'), readPack(w.assets, 'elephant'), this.shelf.arrays(['fine/elephant_c.bin'], 2048, 'color'), this.shelf.arrays(['fine/elephant_n.bin'], 2048, 'data')]); if (!alive || !t || !c || !n) return; packs = [pen, el]; this.bytes += pen.bytes + el.bytes;
        const body = goods(t), gl = glass(), wa = pond(T); mats = [body, gl, wa]; const G = new THREE.Group(), m = new THREE.Mesh(pen.m.body, body), water = new THREE.Mesh(pen.m.water, wa), win = new THREE.Mesh(pen.m.glass, gl); m.receiveShadow = true; water.userData.noShadow = win.userData.noShadow = true; win.renderOrder = 4; water.renderOrder = 3; G.add(m, water, win);
        for (const [i, [x, h, z, a, k]] of (pen.x.elephants as number[][]).entries()) { const q = elephant(c, n, i * 2.7 + .8), g = new THREE.Group(), lods = [0, 1, 2].map(l => { const o = new THREE.Mesh(el.m['skin' + l], q.skin); o.visible = l === 1; g.add(o); return o; }), hair = new THREE.Mesh(el.m.hair, q.hair); g.add(hair); g.position.set(x, h, z); g.rotation.y = -a; g.scale.setScalar(k); G.add(g); beasts.push({ skin: q, lods, hair, x: PEN[0] + x, z: PEN[1] + z }); mats.push(q.skin, q.hair); }
        const mt = await this.show(G, PEN[0], y, PEN[1], 12); if (!alive) mt.dispose(); else mounts.push(mt);
      },
      near: (_d, p, dt) => { T.value += dt; for (const b of beasts) { b.skin.t.value = T.value; const d = hypot(b.x - p[0], b.z - p[2], y + 1.5 - p[1]), l = d < 26 ? 0 : d < 90 ? 1 : 2; b.lods.forEach((o, i) => { o.visible = i === l; }); b.hair.visible = d < 45; } },
      drop: () => { alive = false; for (const m of mounts.splice(0)) m.dispose(); beasts.length = 0; for (const p of packs) { this.bytes -= p.bytes; for (const g of Object.values(p.m)) g.dispose(); } packs = []; for (const m of mats) m.dispose(); mats = []; this.shelf.put(); } }; return self;
  }
  /** 环形商场底层的五间店：位置和朝向与 east/mall.ts 的第几间一一对应 */
  private shops(): Part {
    const w = this.w, y = gOld(EGG_O[0], EGG_O[1]), mounts: Mount[] = []; let packs: Pack[] = [], mats: THREE.Material[] = [], rows: { x: number; y: number; z: number; near: THREE.Object3D[]; far: THREE.Mesh[]; up: boolean }[] = [], alive = false; const mid = fineBay(2);
    return { x: mid.x, z: mid.z, state: 0, load: async () => {
      alive = true; const [t, front, ...ps] = await Promise.all([this.shelf.get(), readPack(w.assets, 'front'), ...[0, 1, 2, 3, 4].map(i => readPack(w.assets, 'shop' + i))]); if (!alive || !t) return; packs = [front, ...ps]; for (const p of packs) this.bytes += p.bytes; const body = goods(t), gl = glass(.10, .010); mats = [body, gl];
      { const o = new THREE.Mesh(front.m.body, body), q = new THREE.Mesh(front.m.glass, gl); o.receiveShadow = true; q.userData.noShadow = true; q.renderOrder = 4; const g = new THREE.Group(); g.add(o, q); const m = await this.show(g, mid.x, y, mid.z, 40); if (!alive) { m.dispose(); return; } mounts.push(m); }
      for (const [i, p] of ps.entries()) { const b = fineBay(i), G = new THREE.Group(), add = (g: THREE.BufferGeometry, m: THREE.Material, cast: boolean) => { const o = new THREE.Mesh(g, m); o.userData.noShadow = !cast; o.receiveShadow = true; G.add(o); return o; }, front = add(p.m.front, body, true), inside = add(p.m.inside, body, false), win = add(p.m.glass, gl, false), far = [add(p.m.far0, body, false), add(p.m.far1, body, false)]; win.renderOrder = 4; for (const o of far) o.visible = false; G.rotation.y = -b.a; const g = new THREE.Group(); g.add(G); const m = await this.show(g, b.x, y, b.z, 14); if (!alive) { m.dispose(); return; } mounts.push(m); rows.push({ x: b.x, y, z: b.z, near: [front, inside, win], far, up: false }); }
      // 楼上三层：同样五间店换着排，只用远景的那两档，横向按弧长放大一点
      for (let f = 1; f < 4; f++) for (let i = 0; i < 5; i++) { const b = fineBay(i, f), p = ps[(i + f * 2) % 5], G = new THREE.Group(), far = [p.m.far0, p.m.far1].map(g => { const o = new THREE.Mesh(g, body); o.userData.noShadow = true; o.receiveShadow = true; o.visible = false; G.add(o); return o; }), win = new THREE.Mesh(p.m.glass, gl); win.userData.noShadow = true; win.renderOrder = 4; win.visible = false; G.add(win); G.rotation.y = -b.a; G.scale.x = 1 + f * .044; const g = new THREE.Group(); g.add(G); const m = await this.show(g, b.x, y + f * 5.4, b.z, 14); if (!alive) { m.dispose(); return; } mounts.push(m); rows.push({ x: b.x, y: y + f * 5.4, z: b.z, near: [win], far, up: true }); }
    }, near: (_d, p) => { for (const r of rows) { const d = hypot(r.x - p[0], r.z - p[2], r.y + 2 - p[1]), l = r.up ? d < 16 ? 1 : 2 : d < 42 ? 0 : d < 130 ? 1 : 2; for (const o of r.near) o.visible = r.up ? d < 60 : l === 0; r.far.forEach((o, i) => { o.visible = i === l - 1; }); } },
    drop: () => { alive = false; for (const m of mounts.splice(0)) m.dispose(); rows = []; for (const p of packs) { this.bytes -= p.bytes; for (const g of Object.values(p.m)) g.dispose(); } packs = []; for (const m of mats) m.dispose(); mats = []; this.shelf.put(); } };
  }
  update(dt: number) {
    const c = this.w.camera; if (!this.on || c.alt > 4000) { for (const q of this.parts) if (q.state) { q.state = 0; q.drop(); } return; } const p = this.w.site(SITE).toLocal(c.pos);
    for (const q of this.parts) { const d = hypot(q.x - p[0], q.z - p[2], c.agl); if (!q.state && d < NEAR) { q.state = 1; q.load().then(() => { if (q.state === 1) q.state = 2; }, e => console.error('精细模型', e)); } else if (q.state && d > FAR) { q.state = 0; q.drop(); } else if (q.state === 2) q.near(d, p, dt); }
  }
  setChapter(ch: number) { this.on = ch === -2; }
  stats() { return { 精细: this.parts.filter(q => q.state === 2).length, fineBytes: this.bytes + this.shelf.bytes }; }
}
