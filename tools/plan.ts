// 设计图纸预览页：不载入地球，只开图纸界面。由 tools/plan.mjs 打包运行。
import * as THREE from 'three';
import type { World } from '../contracts/world.ts';
import mod from '../src/plans/index.ts';
import * as style from '../src/ui/style.ts';
import { tasks } from '../src/vaults/tasks.ts';

let busy = 0, stage: { render(r: THREE.WebGLRenderer, dt: number, W: number, H: number): void } | undefined; const st = document.createElement('style'); st.textContent = Object.values(style).filter(v => typeof v === 'string').join('\n'); document.head.append(st);
const world = { setStage(s?: typeof stage) { stage = s; }, on: () => () => {}, emit() {}, jobs: { run: (t: string, p: unknown) => { busy++; return new Promise((ok, no) => setTimeout(async () => { try { ok((await tasks[t](p as never))[0]); } catch (e) { no(e); } finally { busy--; } }, 0)); } } } as unknown as World;
const cv = document.getElementById('view') as HTMLCanvasElement, q = devicePixelRatio, r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: true, reversedDepthBuffer: true }); r.setPixelRatio(1); let id = '';
/** 打开一张图，等几何都到齐、线稿画完 */
async function plan(s: string, sheet: string) {
  const W = innerWidth * q, H = innerHeight * q; r.setSize(W, H, false); if (s !== id) { if (!mod.open(world, s, sheet)) return { err: '没有这座楼' }; id = s; } else mod.view!.show(sheet); for (let i = 0; i < 6000 && (busy || mod.view!.state.left); i++) await new Promise(a => setTimeout(a, 20)); mod.view!.show(sheet); for (let i = 0; i < 6; i++) stage!.render(r, .4, W, H); r.getContext().finish(); const b = mod.view!.state;
  return { ...b, sheets: [...document.querySelectorAll<HTMLElement>('.plans [data-id]')].map(e => e.dataset.id) };
}
Object.assign(window, { plan });
