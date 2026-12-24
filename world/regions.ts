// 各省精细地形的生成配置。引擎读的清单在 src/shared/terrain.ts 的 PROVINCES，范围和文件名两边要一致。
// 加一个省：这里和 PROVINCES 各加一条，在 world/dem.py 的 AREAS 里加裁剪范围，然后跑 dem.py 和 province.ts --p=编号。
export interface Region {
  id: string; /** 西、东、南、北 */ box: [number, number, number, number]; /** 每度多少格：240 是 15 角秒，300 是 12 角秒 */ k: number;
  /** world/dem.py 裁出来的原始高程 */ dem: string; /** 写进 assets/earth 的文件名 */ height: string; streams: string;
  /** 四周多算多少度，算完裁掉：边上的河才接得上外面的来水 */ pad: number;
  /** 有大片平原的省：平原上的水网不靠侵蚀，见 plain.ts */ plain?: Plain;
}
export interface Zone { /** 河道间距（米） */ s: number; /** 人工开的河网：方格的转角（度）、长宽比、抖动 */ grid?: [number, number, number]; /** 除了汇水的主干，再连通多少条边 */ loop: number; /** 河湾有多弯：0 是运河，1 是自由摆动的平原河 */ bend: number }
export interface Plain {
  /** 从省外流进来的大河：经度、纬度、上游面积（平方公里） */ inflow: [number, number, number][];
  /** 有名的运河和干渠 [编号, 半宽, 折线] */ canals: [string, number, [number, number][]][];
  /** 一处平原是哪一类水网。z 是地面高度，sea 是离海多少公里 */ zone(lon: number, lat: number, z: number, sea: number): Zone;
  /** 底图把真实海岸往东推过，推出来的地方有一份重复的太湖：这个范围里的湖打碎成湖荡 */ twin?: [number, number, number, number];
}

const LIXIA: Zone = { s: 2500, grid: [2, 1.25, .2], loop: .34, bend: .1 }, KEN: Zone = { s: 2700, grid: [-45, 1.5, .09], loop: .2, bend: 0 }, SHUI: Zone = { s: 2100, loop: .42, bend: .22 }, GAO: Zone = { s: 2700, loop: .24, bend: .2 };
export const REGIONS: Record<string, Region> = {
  hegu: { id: 'hegu', box: [103.2, 114.7, 29.1, 45.7], k: 300, dem: 'dem15.bin', height: 'province', streams: 'streams', pad: 0 },
  yunjian: { id: 'yunjian', box: [116.8, 123.6, 28.9, 37.7], k: 240, dem: 'dem15_yunjian.bin', height: 'yunjian', streams: 'yunjian_rivers', pad: .4, plain: {
    inflow: [[116.4, 32.36, 95000], [116.4, 33.35, 12000], [116.4, 33.8, 5000], [116.4, 34.28, 3000]],
    canals: [
      ['运河', 38, [[117.32, 34.62], [117.75, 34.45], [118.1, 34.2], [118.3, 33.97], [118.62, 33.82], [118.98, 33.62], [119.2, 33.35], [119.34, 33.05], [119.42, 32.72], [119.46, 32.45], [119.47, 32.27]]],
      ['运河', 34, [[119.55, 32.17], [119.72, 31.98], [119.98, 31.77], [120.3, 31.56], [120.58, 31.32], [120.66, 31.0], [120.73, 30.76], [120.5, 30.55], [120.3, 30.42]]],
      ['灌溉总渠', 60, [[118.98, 33.27], [119.2, 33.4], [119.6, 33.62], [120.05, 33.84], [120.5, 34.02]]],
      ['新沭河', 55, [[118.55, 34.72], [118.95, 34.72], [119.2, 34.78]]],
    ],
    twin: [121.2, 122.7, 30.85, 31.6],
    zone(lon, lat, z, sea) {
      if (lat > 36.6) return sea < 22 && z < 5 ? { s: 3400, grid: [6, 1.3, .12], loop: .22, bend: 0 } : { s: 5200, loop: .16, bend: .7 };
      if (lat > 32.25 && lat < 34.95 && z < 6 && sea < 42) return KEN;
      if (lat > 32.35 && lat < 34.1 && z < 4.6 && lon > 119.3) return LIXIA;
      if (lat < 32.02 && lat > 29.75 && z < 7.5 && lon > 119.7) return SHUI;
      if (lat < 32.8 && lat > 31.8 && z < 9 && lon > 119.6) return GAO;
      if (lat < 32.1 && z < 15) return { s: 2900, loop: .22, bend: .45 };
      return { s: 5000, loop: .2, bend: 1 };
    },
  } },
};
