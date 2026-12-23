// 读取预先压缩好的贴图数组。颜色为 BC7，两通道数据为 BC5，占用是未压缩的四分之一，启动时也不用解码。
import type * as THREE from 'three';
import type { Assets, Jobs } from '../../contracts/world.ts';
import { TexArray } from './gl.ts';
let index: Promise<{ avg: Record<string, number[]> } | undefined> | undefined;
export const bakeIndex = (assets: Assets) => index ??= assets.json('assets/bake/index.json');
export async function baked(r: THREE.WebGLRenderer, assets: Assets, jobs: Jobs, files: string[], o: { size: number; kind: 'color' | 'data'; aniso?: number }): Promise<{ tex: THREE.Texture; bytes: number } | undefined> {
  const gl = r.getContext() as WebGL2RenderingContext, color = o.kind === 'color', e7 = gl.getExtension('EXT_texture_compression_bptc'), e5 = gl.getExtension('EXT_texture_compression_rgtc'); if (!e7 || !e5 || !await bakeIndex(assets)) return;
  const a = new TexArray(r, { internal: color ? e7.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT : e5.COMPRESSED_RED_GREEN_RGTC2_EXT, format: 0, type: 0, w: o.size, layers: files.length, levels: Math.log2(o.size) + 1, filter: 'trilinear', repeat: true, aniso: o.aniso ?? 8, bytes: 1, block: 16 });
  // 一次只读几个，读完即传，内存里不会同时放着全部贴图
  let k = 0; const next = async (): Promise<void> => { while (k < files.length) { const i = k++; if (!files[i]) continue; const d = new Uint8Array(await assets.bytes('assets/bake/' + files[i])); await new Promise<void>(ok => jobs.upload(() => { a.putAll(i, d); ok(); }, 5)); } };
  try { await Promise.all([next(), next(), next()]); } catch (e) { console.error('贴图数组', e); a.dispose(); return; } return { tex: a.tex, bytes: a.bytes };
}
