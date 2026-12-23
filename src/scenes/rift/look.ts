// 给 tools/rift_look.ts 用：某个机位该画哪些区块，同步生成。正式画面走 stream.ts，选级规则相同。
import type { Geo } from '../city/mesh.ts';
export interface Rock { pos: Float32Array; nor: Int8Array; idx: Uint32Array }
export interface Part { x: number; y: number; z: number; geo: Geo[]; rock: Rock[]; lamps: number[] }
export function visible(_site: string, _eye: [number, number, number], _ch: number): Part[] { return []; }
