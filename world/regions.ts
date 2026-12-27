// 各省精细地形的生成配置。引擎读的清单在 src/shared/terrain.ts 的 PROVINCES，范围和文件名两边要一致。
import { shapeHaiya } from './haiya.ts';
import { holdBaiyue, shapeBaiyue } from './baiyue.ts';
import { holdPoluo, shapePoluo } from './poluo.ts';
import { holdMengma, shapeMengma } from './mengma.ts';
import { gobi, holdPetra, shapeZhuobaer } from './petra.ts';
import { holdYuema, shapeYuema } from './yuema.ts';
import { holdBay, shapeTuofeng } from './yinyue.ts';
import { bank, basin } from '../src/shared/basin.ts';
import { smooth } from '../src/shared/noise.ts';
import type { Dem } from './shape.ts';
// 加一个省：这里和 PROVINCES 各加一条，在 world/dem.py 的 AREAS 里加裁剪范围，然后跑 dem.py 和 province.ts --p=编号。
export interface Region {
  id: string; /** 西、东、南、北 */ box: [number, number, number, number]; /** 每度多少格：240 是 15 角秒，300 是 12 角秒 */ k: number;
  /** world/dem.py 裁出来的原始高程 */ dem: string; /** 写进 assets/earth 的文件名 */ height: string; streams: string;
  /** 实际计算的范围，比写出的大：一次算完再切成几份，叠着的地方才一模一样 */ calc?: [number, number, number, number]; /** 同一次计算里另外写出的省 */ also?: { id: string; box: [number, number, number, number]; height: string; streams: string; high?: boolean }[];
  /** 四周多算多少度，算完裁掉：边上的河才接得上外面的来水 */ pad: number;
  /** 有大片平原的省：平原上的水网不靠侵蚀，见 plain.ts */ plain?: Plain;
  /** 先修底图：书里的地方要平地、海湾、盆地的 */ shape?(m: Dem, log: (...a: unknown[]) => void): void;
  /** 从省外流进山里的大河：在四周多算的那圈里、这一点附近最低的谷底加上游面积（平方公里） */ feed?: [lon: number, lat: number, km2: number][];
  /** 山里的河线加密一倍，弯得更自然 */ wind?: boolean; /** 侵蚀的时候也守住 hold 那一片，河不会一路切到大江的水位 */ firm?: boolean; /** 保留修过的底图的程度 0–1（场地和它的近海）；写了这一条的省，别处的岸也不会被切到海面以下 */ hold?(lon: number, lat: number): number;
  /** 山间平地的程度 0–1：侵蚀只管在上面找河道，地面照修过的底图，河水比平地低三四米 */ basin?: { weight(lon: number, lat: number): number; /** 河在平地上绕多大的弯 0–1 */ wander(lon: number, lat: number): number; /** 找河道时垫高多少米，只为让支流绕开场地，不改地面 */ shun(lon: number, lat: number): number; /** 汇水多少平方公里算一条河；不写是 45 */ least?(lon: number, lat: number): number; /** 大河半宽的上限（米） */ cap?(lon: number, lat: number): number; /** 支流收窄的程度 0–1：汇水大，但书里这一带只有卫河一条大河 */ narrow(lon: number, lat: number): number }; /** 河最多半宽多少米 */ cap?(lon: number, lat: number): number;
  /** 有三千米以上的高山：高程 0.25 米一级，水位 0.1 米一级 */ high?: boolean;
  /** 深山峡谷：干流两岸可以陡，不压成宽谷 */ gorge?: boolean; /** 戈壁的程度 0–1：溪流不从这里起头 */ dry?(lon: number, lat: number): number;
  /** 自查用的晕渲图：名字、西、东、南、北 */ views?: [string, number, number, number, number][];
}
export interface Zone { /** 河道间距（米） */ s: number; /** 人工开的河网：方格的转角（度）、长宽比、抖动 */ grid?: [number, number, number]; /** 除了汇水的主干，再连通多少条边 */ loop: number; /** 河湾有多弯：0 是运河，1 是自由摆动的平原河 */ bend: number; /** 没人管过的沼泽（wild）：上游面积够这么多平方公里才画成河 */ min?: number }
export interface Plain {
  /** 从省外流进来的大河：经度、纬度、上游面积（平方公里） */ inflow: [number, number, number][];
  /** 有名的运河和干渠 [编号, 半宽, 折线] */ canals: [string, number, [number, number][]][];
  /** 一处平原是哪一类水网。z 是地面高度，sea 是离海多少公里 */ zone(lon: number, lat: number, z: number, sea: number): Zone;
  /** 滩涂宽度的倍数，默认 1（江浙的泥滩） */ mud?: number; /** 小于这么多格的岛按石头岛算，不画水网和潮沟 */ isle?: number; /** 没有人修过的海岸：不画海堤 */ wild?: boolean;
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
  }, views: [['lixiahe', 119, 121, 32.4, 34.2], ['jiangnan', 119.6, 121.8, 30.3, 32.1], ['huaibei', 116.8, 119, 32.6, 34.6], ['zhe', 119, 121.5, 28.9, 30.6]] },
  // 锦川是海涯北边的一块，两省的河连在一起，一起算
  haiya: { id: 'haiya', box: [104.8, 117.4, 20, 25.3], calc: [104.8, 117.4, 20, 29.85], also: [{ id: 'jinchuan', box: [105.6, 110, 24.85, 29.55], height: 'jinchuan', streams: 'jinchuan_rivers' }], k: 240, dem: 'dem15_haiya.bin', height: 'haiya', streams: 'haiya_rivers', pad: .4, shape: shapeHaiya, wind: true, basin: { weight(lon, lat) { const b = bank(lon, lat).d; const u = basin(lon, lat); return u > .55 && b > .27 ? smooth(.55, .97, u) : 0; }, wander: (lon, lat) => { const b = bank(lon, lat).d; return b > 0 ? smooth(.4, 4, b) : 0; }, shun: (lon, lat) => { let k = 14 * smooth(1.3, .8, Math.hypot((lon - 107.973) / .058, (lat - 24.042) / .045)); /* 卫府城、基地和昆镇：支流从两边绕过去；锦河市、奇点城和三个镇也一样 */ for (const [a, b, r] of [[107.6, 26.35, 7.2], [107.85, 26.35, 5], [107.48, 26.8, 1.9], [107.78, 26.8, 1.9], [108, 25, 2.6]]) k = Math.max(k, 14 * smooth(1.25, .85, Math.hypot((lon - a) * 99.8, (lat - b) * 111.2) / r)); return k; }, narrow: basin, cap: (lon, lat) => lat > 27.3 ? 88 : 1e9 /* 峡谷里的大河窄而急，和河谷省那一头一样宽 */, least: (lon, lat) => 45 - 33 * smooth(24.5, 24.75, lat) * basin(lon, lat) /* 天水的支流，大大小小上百条（740） */ },
    // 红河、沱江、泸江、南盘江、北盘江、六冲河。柳江、武水、汀江的上游在计算范围里，不用另外加
    feed: [[104.62, 21.95, 41000], [104.62, 21.05, 45000], [104.62, 23.1, 6000], [104.62, 24.7, 44000], [104.62, 26.3, 4500], [104.62, 27.1, 3000]],
    plain: { inflow: [], canals: [], mud: .55, isle: 450,
      zone(lon, lat, z, sea) {
        if (lon < 107.3 && lat < 21.6) return z < 5 ? { s: 2700, grid: [28, 1.35, .16], loop: .26, bend: .12 } : { s: 4000, loop: .2, bend: .8 }; // 西南角的大三角洲：堤围和直渠
        if (lon > 112.55 && lon < 114.1 && z < 6) return { s: 2200, loop: .44, bend: .3 }; // 中部的三角洲：汊道和基塘
        if (sea < 14 && z < 5) return { s: 3200, loop: .04, bend: .8 };
        return { s: 4600, loop: .05, bend: 1 };
      },
    }, views: [['beibu', 107.4, 109.4, 21, 22.9], ['delta', 112.3, 114.4, 21.5, 23.4], ['red', 105, 107.4, 20, 21.6], ['karst', 106.6, 109, 23.2, 25.2], ['shihao', 111.6, 112.9, 21.2, 22.7], ['ding1', 108.15, 108.65, 21.45, 21.85], ['jinchuan', 105.6, 110, 24, 29.55], ['jinhe', 107.0, 108.7, 25.9, 27.2], ['mafu', 107.2, 108.9, 24.2, 25.6]] },
  // 海峡两岸：北岸低丘，南岸沼泽林和潮沟；没有从省外流进来的大河
  baiyue: { id: 'baiyue', box: [99, 107.6, -2.6, 6.6], k: 240, dem: 'dem15_baiyue.bin', height: 'baiyue', streams: 'baiyue_rivers', pad: .4, shape: shapeBaiyue, wind: true, hold: holdBaiyue,
    plain: { inflow: [], canals: [], mud: .6, isle: 450, wild: true,
      zone(lon, lat, z, sea) {
        if (sea < 14 && z < 5) return { s: 900, loop: .05, bend: 1, min: 3.4 }; // 海边的沼泽林：潮沟密，有的连成网
        if (z < 9) return { s: 1000, loop: .015, bend: 1, min: 8 }; // 往里是泥炭沼泽，河稀、弯得厉害
        return { s: 1100, loop: 0, bend: 1, min: 14 };
      },
    }, views: [['strait', 103.3, 104.6, .7, 1.9], ['port', 103.75, 104.05, 1.1, 1.4], ['swamp', 102.6, 104, -1.2, .4], ['north', 101, 103.6, 3, 5.5]] },
  // 落霞行省最南的一片：驼峰王国。海边是银月湾，东面一道道平行的长岭，卓巴尔河从北边低地下来
  tuofeng: { id: 'tuofeng', box: [90.7, 94.1, 20, 24.6], k: 240, dem: 'dem15_tuofeng.bin', height: 'tuofeng', streams: 'tuofeng_rivers', pad: .4, shape: shapeTuofeng, wind: true, hold: holdBay,
    plain: { inflow: [], canals: [], mud: .6, isle: 450, wild: true,
      zone(lon, lat, z, sea) {
        if (sea < 14 && z < 5) return { s: 1500, loop: .08, bend: .9, min: 5 }; // 海边的潮沟
        return { s: 2400, loop: .06, bend: .9, min: 12 };
      },
    }, views: [['bay', 91.95, 92.45, 21.05, 21.55], ['lower', 91.6, 92.8, 21, 22.6]] },
  // 婆罗行省：永流河从西边的高原到东海岸的一整条带子。东岸是大三角洲，种水稻、甘蔗和棉花；西岸窄，背后是一道陡崖
  poluo: { id: 'poluo', box: [72.3, 83.4, 15.6, 21.2], k: 240, dem: 'dem15_poluo.bin', height: 'poluo', streams: 'poluo_rivers', pad: .4, shape: shapePoluo, wind: true, hold: holdPoluo,
    plain: { inflow: [], canals: [], mud: .7, isle: 450, wild: true,
      zone(lon, lat, z, sea) {
        if (sea < 9 && z < 4) return { s: 1700, loop: .07, bend: .9, min: 5 }; // 海边的红树林和潮沟
        if (lon > 80.4 && lat < 17.1 && z < 14) return { s: 2700, loop: .14, bend: .55, min: 6 }; // 三角洲上的灌渠和老河道
        return { s: 4200, loop: .05, bend: 1, min: 12 };
      },
    }, views: [['delta', 80.9, 82.6, 15.9, 17.3], ['jjl', 81.95, 82.4, 16.36, 16.72], ['jiaotou', 81.05, 81.45, 16.0, 16.4], ['xifan', 72.6, 73.4, 18.7, 19.4], ['tiandu', 76, 77.2, 18.7, 19.6], ['shizhou', 73.2, 74.8, 19.4, 20.6], ['qianzhu', 80.7, 81.7, 17.1, 18]] },
  // 婆罗行省东北角：塔桑河从北面的山里下来，穿过平原，在猛犸城东边入海。西南是丘陵和高原，白虎城、烈马城在那边
  mengma: { id: 'mengma', box: [84.3, 89.8, 19, 26.4], k: 240, dem: 'dem15_mengma.bin', height: 'mengma', streams: 'mengma_rivers', pad: .4, shape: shapeMengma, wind: true, hold: holdMengma,
    plain: { inflow: [], canals: [], mud: .8, isle: 450, wild: true,
      zone(lon, lat, z, sea) {
        if (sea < 60 && z < 4 && lon > 88.1) return { s: 1500, loop: .12, bend: 1, min: 4 }; // 河口以东是红树林，潮沟连成网
        if (sea < 9 && z < 4) return { s: 1800, loop: .06, bend: .9, min: 6 };
        return { s: 4200, loop: .05, bend: 1, min: 14 };
      },
    }, views: [['city', 87.7, 88.15, 21.62, 22.0], ['mouth', 87.3, 88.9, 21.3, 22.8], ['mid', 87.4, 89.2, 22.6, 24.4], ['north', 87.2, 89.4, 24.4, 26.4], ['west', 84.3, 87.3, 19, 22.8]] },
  // 跃马行省中间一段：水坝城、它的水库和南北两片平原，夹在河谷和云间两份中间，两边都不重叠
  yuema: { id: 'yuema', box: [114.75, 116.75, 29.4, 32.6], k: 240, dem: 'dem15_yuema.bin', height: 'yuema', streams: 'yuema_rivers', pad: .4, shape: shapeYuema, wind: true, hold: holdYuema, firm: true,
    plain: { inflow: [], canals: [], isle: 450, wild: true, zone: () => ({ s: 4000, loop: .08, bend: .9, min: 10 }) },
    views: [['dam', 116, 116.5, 30.25, 30.65], ['south', 115.4, 116.75, 29.6, 30.8], ['north', 115, 116.75, 31, 32.6]] },
  // 卓巴尔山脉和卓巴尔河：东边一份是佩特拉、山北的高原戈壁和穿山的峡谷，西边一份是山外的谷地，往南接驼峰王国。两份一起算
  zhuobaer: { id: 'zhuobaer', box: [97.2, 102.3, 27, 32.4], calc: [92.2, 102.3, 24.15, 32.4], also: [{ id: 'zhuoxia', high: true, box: [92.2, 97.95, 24.15, 28], height: 'zhuoxia', streams: 'zhuoxia_rivers' }], k: 240, dem: 'dem15_zhuobaer.bin', height: 'zhuobaer', streams: 'zhuobaer_rivers', pad: .4, shape: shapeZhuobaer, wind: true, hold: holdPetra, high: true, gorge: true, dry: gobi,
    plain: { inflow: [], canals: [], isle: 450, wild: true, zone: () => ({ s: 3000, loop: .06, bend: .9, min: 14 }) },
    views: [['petra', 99.9, 100.7, 30.1, 30.9], ['gobi', 99, 102.2, 30, 32.3], ['gorge', 98.2, 99.4, 27.9, 29], ['assam', 92.4, 96, 24.6, 27.6]] },
};
