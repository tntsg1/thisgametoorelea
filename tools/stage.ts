// 只有展台的页面：不载入地球，直接把一件图鉴模型放进真正的展台渲染。由 stage.mjs 打包并截图。
import * as THREE from 'three';
import type { World } from '../contracts/world.ts';
import { EXHIBITS } from '../src/gallery/models/index.ts';
import { tasks } from '../src/gallery/models/tasks.ts';
import { Studio } from '../src/gallery/stage.ts';
const cv = document.createElement('canvas'); document.body.append(cv); const r = new THREE.WebGLRenderer({ canvas: cv, preserveDrawingBuffer: true, antialias: false }); r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace;
const cam = { viewW: 1, viewH: 1 }, world = { camera: cam, chapter: 630, jobs: { run: async (n: string, p: unknown) => (await tasks[n](p))[0] } } as unknown as World, s = new Studio(world); s.free = 0;
Object.assign(window, { ids: Object.keys(EXHIBITS), shot: async (id: string, W: number, H: number, o: { cut?: boolean; yaw?: number; pitch?: number; zoom?: number; t?: number }) => {
  r.setSize(W, H, false); cam.viewW = W; cam.viewH = H; const e = await EXHIBITS[id](); await s.show(e); const D = Math.PI / 180; if (o.yaw !== undefined) s.want.yaw = o.yaw * D; if (o.pitch !== undefined) s.want.pitch = o.pitch * D; if (o.zoom !== undefined) s.want.zoom = o.zoom; s.yaw = s.want.yaw; s.pitch = s.want.pitch; s.zoom = s.want.zoom; s.cutOn = !!o.cut && !!e.cut; s.idle = 0; let calls = 0, tris = 0; s.obj!.traverse(x => { const m = x as THREE.Mesh; if (m.isMesh) { calls++; const g = m.geometry; tris += (g.index?.count ?? g.getAttribute('position').count) / 3; } });
  for (let i = 0; i < 3; i++) { s.render(r, i ? (i === 1 ? 1.2 : o.t ?? 0) : .4, W, H); s.idle = 0; } const q = r.getContext(), err = q.getError(); return { calls, tris, err };
} });
