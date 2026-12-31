// 布格拉半空的线：楼群之间按次收钱的缆车、从大裂谷那边通到拆解塔楼顶的货运索道。都是推测。
import type { Item } from '../city/kit.ts';
import type { Host } from './hang.ts';

/** 楼群之间的缆车。at 是六列高楼 */
export function cableCars(_at: Host[][]): Item[] { return []; }
/** 货运索道：从城北进来，到每座拆解塔的楼顶。roofs 是楼顶站台的 [x, z, 离地高] */
export function cargoRope(_roofs: [number, number, number][]): Item[] { return []; }
