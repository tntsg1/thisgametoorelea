// 大裂谷：巨门、起源城、深渊、天然岩壁。镜头进到一百七十公里内才开始加载，离开二十秒后全部释放。
import type { WorldModule } from '../../../contracts/world.ts';
import { RiftStream } from './stream.ts';
let s: RiftStream | undefined; const ms: number[] = [];
const mod: WorldModule & { stream?: RiftStream } = {
  id: 'rift', init(w) { s = mod.stream = new RiftStream(w); }, update(_w, dt) { if (!s) return; const t = performance.now(); s.update(dt); ms.push(performance.now() - t); if (ms.length > 600) ms.shift(); },
  stats() { const q = [...ms].sort((a, b) => a - b); return { ...(s?.stats() ?? {}), 裂谷主线程p99: +(q[q.length * .99 | 0] ?? 0).toFixed(2) }; }, dispose() { s?.dispose(); s = mod.stream = undefined; },
};
export default mod;
