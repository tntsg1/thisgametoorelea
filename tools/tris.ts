// 数一件模型在三个状态下各画多少三角：合上、剖开、走近某一段舱室。用法见 tris.mjs。
import { ready, fine } from '../src/gallery/models/tasks.ts';
import { MODELS } from '../src/gallery/models/list.ts';
import { load, calls } from '../src/gallery/models/pack.ts';
for (const id of process.argv.slice(2)) { let t = Date.now(); const r = await ready(id); console.log('建模', Date.now() - t, 'ms', r.chunks.map(c => `${c.node || '-'}|${c.mat}${c.inner ? '|内' : ''}:${Math.round(c.idx.length / 3)}x${1 + (c.also?.length ?? 0)}`).join('  '));
const f = MODELS[id].inner?.fine; let F: number[] = [], S = f?.tiles ?? []; if (f) { t = Date.now(); for (let i = 0; i < S.length; i++) { const q = await fine(id, i); F.push(q.chunks.reduce((s, c) => s + c.idx.length / 3, 0)); } console.log('细节', Date.now() - t, 'ms', F.map((n, i) => `${S[i].lo[2]},${S[i].lo[1]}:${n}`).join(' ')); }
const L = load(r, F, S, f?.near); console.log('合上', Math.round(L.shut), '剖开', Math.round(L.open), '走近最多', Math.round(Math.max(0, ...L.near)), L.near.map(Math.round).join(' '), '绘制', calls(MODELS[id], r), r.glow?.n); }
