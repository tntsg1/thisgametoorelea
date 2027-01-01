// 立面与表面样式表。Worker 用 fh/bay 对齐窗格，着色器从同一张表（纹理）取其余参数，因此远近两级的窗户在同一位置。
export const LAYERS = ['concrete', 'concrete_worn', 'concrete_panel', 'brick', 'plaster', 'corrugated', 'rust', 'roof_tile', 'asphalt', 'road_worn', 'paving', 'rubble', 'gravel', 'dirt', 'rock_mossy', 'bark', 'foliage', 'leaf_a', 'leaf_b', 'mud', 'grass', 'litter'] as const;
export type Layer = typeof LAYERS[number];
export const LY = Object.fromEntries(LAYERS.map((n, i) => [n, i])) as Record<Layer, number>;

export const enum K { Plain = 0, Window, Curtain, Mega, Section, Road, Roof, Leaf, Lamp, Shed, Hive, Sign, Crown, Glow, Ground, Post, Text }
export interface Sty {
  k: K; /** 层高、开间（米） */ fh: number; bay: number; /** 底层高度，0 表示没有底商 */ gf: number;
  /** 窗宽、窗高占比，窗中心在层高中的位置，窗洞进深（米） */ ww: number; wh: number; wy: number; rec: number;
  /** 窗框颜色与竖梃数 */ frame: [number, number, number]; mull: number;
  /** 玻璃颜色与反射强度 */ glass: [number, number, number]; refl: number;
  /** 破窗、亮灯、窗帘概率；band：每隔几层一条磁轨带或设备层 */ brk: number; lit: number; cur: number; band: number;
}
const D: Sty = { k: K.Plain, fh: 3, bay: 3.3, gf: 0, ww: .5, wh: .5, wy: .52, rec: .22, frame: [.5, .5, .48], mull: 1, glass: [.03, .04, .045], refl: .8, brk: .3, lit: .4, cur: .3, band: 0 };
const s = (o: Partial<Sty>): Sty => ({ ...D, ...o });
export const STY = {
  plain: s({}),
  // 住宅
  flat: s({ k: K.Window, fh: 3, bay: 3.4, ww: .56, wh: .5, rec: .2, cur: .5, brk: .4 }),
  flatOld: s({ k: K.Window, fh: 2.9, bay: 3.0, ww: .46, wh: .47, rec: .16, frame: [.33, .38, .34], mull: 2, cur: .45, brk: .5 }),
  flatBay: s({ k: K.Window, fh: 3.1, bay: 4.2, ww: .72, wh: .62, wy: .5, rec: .3, frame: [.2, .2, .2], mull: 2, brk: .4 }),
  // 办公
  office: s({ k: K.Window, fh: 3.9, bay: 3.6, gf: 5.2, ww: .74, wh: .56, rec: .4, frame: [.22, .22, .23], mull: 1, brk: .35, lit: .5, cur: .15 }),
  ribbon: s({ k: K.Window, fh: 3.8, bay: 4.5, gf: 5.5, ww: 1.0, wh: .5, wy: .55, rec: .32, frame: [.25, .26, .27], mull: 2, brk: .35, cur: .2 }),
  grid: s({ k: K.Window, fh: 4.2, bay: 4.2, gf: 6, ww: .8, wh: .78, wy: .5, rec: .85, frame: [.18, .18, .19], mull: 1, brk: .4 }),
  curtain: s({ k: K.Curtain, fh: 4, bay: 1.8, gf: 6, ww: .95, wh: .72, wy: .56, rec: .08, frame: [.36, .37, .38], mull: 0, glass: [.035, .055, .07], refl: 1, brk: .22, lit: .06, band: 15 }),
  curtainG: s({ k: K.Curtain, fh: 4.1, bay: 2.1, gf: 7, ww: .96, wh: .76, wy: .55, rec: .08, frame: [.2, .22, .22], mull: 0, glass: [.03, .06, .055], refl: 1, brk: .22, lit: .06, band: 18 }),
  // 六百米以上的巨楼：竖向结构肋，隔若干层一道磁轨交通层（85）
  mega: s({ k: K.Mega, fh: 4.6, bay: 4.6, gf: 14, ww: .82, wh: .64, wy: .54, rec: .7, frame: [.2, .2, .21], mull: 1, glass: [.03, .045, .055], refl: .95, brk: .3, lit: .05, band: 13 }),
  megaB: s({ k: K.Mega, fh: 4.8, bay: 3.2, gf: 16, ww: .66, wh: .74, wy: .52, rec: .9, frame: [.3, .3, .29], mull: 0, brk: .32, lit: .05, band: 16 }),
  // 理想城：有人住、常年维修的整面玻璃和白色外壳，没有破窗，夜里大半亮着
  pane: s({ k: K.Curtain, fh: 4.2, bay: 2.8, gf: 9, ww: .97, wh: .84, wy: .52, rec: .06, frame: [.62, .65, .68], mull: 0, glass: [.05, .068, .085], refl: 1, brk: 0, lit: .4, cur: .1, band: 24 }),
  // 理想城的外壳。brk 写负数是花样编号：−1 竖缝宽窄随高度和位置缓缓变化，−2 大斜撑网格罩着整面玻璃，−3 两层一道的横带，宽窄顺着楼身起伏，−4 通透的整面玻璃
  veil: s({ k: K.Mega, fh: 4.8, bay: 2.4, gf: 14, ww: .5, wh: .985, wy: .5, rec: .5, frame: [.5, .52, .55], mull: 0, glass: [.02, .07, .11], refl: 1, brk: -1, lit: .5, cur: 0, band: 0 }),
  brace: s({ k: K.Curtain, fh: 4.8, bay: 4.8, gf: 14, ww: .985, wh: .93, wy: .5, rec: .3, frame: [.7, .73, .76], mull: 0, glass: [.02, .1, .16], refl: 1, brk: -2, lit: .5, cur: 0, band: 0 }),
  wave: s({ k: K.Mega, fh: 9.6, bay: 9.6, gf: 0, ww: 1, wh: .5, wy: .5, rec: .6, frame: [.7, .73, .76], mull: 1, glass: [.02, .085, .135], refl: 1, brk: -3, lit: .5, cur: 0, band: 0 }),
  clear: s({ k: K.Curtain, fh: 4.8, bay: 4.8, gf: 0, ww: .988, wh: .962, wy: .5, rec: .04, frame: [.75, .78, .8], mull: 0, glass: [.03, .115, .17], refl: 1, brk: -4, lit: .5, cur: 0, band: 0 }),
  /** 楼顶的玻璃尖罩：和 clear 一样，层高差一点，着色器靠它认出来，夜里从底下往上透光 */ lantern: s({ k: K.Curtain, fh: 4.75, bay: 4.8, gf: 0, ww: .988, wh: .962, wy: .5, rec: .04, frame: [.75, .78, .8], mull: 0, glass: [.03, .115, .17], refl: 1, brk: -4, lit: .5, cur: 0, band: 0 }),
  shellH: s({ k: K.Mega, fh: 4.6, bay: 9.2, gf: 12, ww: .94, wh: .4, wy: .56, rec: .5, frame: [.24, .25, .27], mull: 2, glass: [.03, .04, .05], refl: 1, brk: 0, lit: .4, cur: .1, band: 22 }),
  shellV: s({ k: K.Mega, fh: 4.8, bay: 4.8, gf: 14, ww: .44, wh: .9, wy: .5, rec: .8, frame: [.3, .31, .33], mull: 0, glass: [.03, .04, .05], refl: 1, brk: 0, lit: .4, cur: .1, band: 26 }),
  podium: s({ k: K.Window, fh: 5.6, bay: 8.4, gf: 7.5, ww: .84, wh: .6, rec: .6, frame: [.2, .2, .2], mull: 3, brk: .5, cur: .05 }),
  // 阳台列（栏板 + 深凹口）、楼梯间、招牌
  balc: s({ k: K.Window, fh: 3, bay: 3.2, ww: .94, wh: .56, wy: .67, rec: 1.1, frame: [.4, .4, .38], mull: 3, brk: .55, cur: .3 }), stair: s({ k: K.Window, fh: 3, bay: 3, ww: .4, wh: .34, wy: .7, rec: .14, brk: .6, cur: 0 }), sign: s({ k: K.Sign, lit: .5 }),
  // 巨壁：混凝土浇筑分格与对拉孔（band = 1 时画分格）
  bigwall: s({ k: K.Plain, fh: 3, bay: 6, band: 1 }), panelwall: s({ k: K.Plain, fh: 3, bay: 3, band: 1 }),
  // 战前科幻构件：合金件、装甲板、磁轨翼缘、肉质、发光面。band 是着色器里的花纹编号
  metal: s({ k: K.Plain, fh: 6, bay: 9, band: 2 }), armor: s({ k: K.Plain, fh: 7.2, bay: 10.8, band: 3 }), maglev: s({ k: K.Plain, fh: 4.4, bay: 12, band: 4 }), /** 磨得照出人影的钢板（天都的天宫，697） */ mirror: s({ k: K.Plain, fh: 6, bay: 9, band: 5 }), glow: s({ k: K.Glow }), /** 招牌、广告的图片（city/posters.ts），贴图坐标就是图集里的位置 */ post: s({ k: K.Post }), /** 招牌上的字（city/hanzi.ts），形状取自字图 */ text: s({ k: K.Text }), /** 飞在天上的钢板：和 armor 一样，只是不映出对面的楼群 */ hull: s({ k: K.Plain, fh: 7.2, bay: 10.8, band: 3.2 }),
  // 清泉市市中心的楼（85）：层高五米，和外墙上的车道一一对应。flow 是通长的幕墙带和流动的白色陶瓷带（gf 写 −1 是花样编号，曲线见 core/form.ts 的 rib），flowE 是荒了以后；nestW 是楼头的停车格
  flow: s({ k: K.Curtain, fh: 5, bay: 7.5, gf: -1, ww: 1, wh: .93, wy: .5, rec: .3, frame: [.6, .63, .66], mull: 0, glass: [.03, .085, .125], refl: 1, brk: -4, lit: .55, cur: 0 }), flowE: s({ k: K.Curtain, fh: 5, bay: 5, gf: -1, ww: 1, wh: .86, wy: .5, rec: .8, frame: [.3, .31, .32], mull: 1, glass: [.03, .05, .06], refl: .8, brk: 1.1, lit: 0, cur: 0 }), sectionF: s({ k: K.Section, fh: 5, bay: 7.5, rec: 7 }), nestW: s({ k: K.Window, fh: 2.5, bay: 4.25, ww: .84, wh: .7, wy: .5, rec: 1.8, frame: [.3, .31, .33], mull: 0, brk: 1.3, lit: .12, cur: 0 }),
  // 新城的另外几种（sites/qingquan/new）：flowT 扭转塔、flowR 环楼，和 flow 只差玻璃颜色；pod 是挂在骨架上的住宅舱；lumeC 是走车的磁悬浮道，白天看得到车，夜里是流动的灯
  flowT: s({ k: K.Curtain, fh: 5, bay: 7.5, gf: -1, ww: 1, wh: .93, wy: .5, rec: .3, frame: [.62, .63, .7], mull: 0, glass: [.075, .066, .13], refl: 1, brk: -4, lit: .5, cur: 0 }), flowR: s({ k: K.Curtain, fh: 5, bay: 7.5, gf: -1, ww: 1, wh: .93, wy: .5, rec: .3, frame: [.62, .66, .68], mull: 0, glass: [.02, .125, .125], refl: 1, brk: -4, lit: .55, cur: 0 }), flowM: s({ k: K.Curtain, fh: 5, bay: 7.5, gf: -1, ww: 1, wh: .93, wy: .5, rec: .3, frame: [.68, .66, .62], mull: 0, glass: [.12, .092, .058], refl: 1, brk: -4, lit: .55, cur: 0 }),
  /* flowD：新城的楼荒了两百年，玻璃掉光，只剩蒙灰的楼板和窗框 */ flowD: s({ k: K.Curtain, fh: 5, bay: 5, gf: -1, ww: 1, wh: .56, wy: .5, rec: 1.6, frame: [.66, .63, .57], mull: 1, glass: [.2, .19, .165], refl: .12, brk: 1.7, lit: 0, cur: 0 }),
  pod: s({ k: K.Window, fh: 14.5, bay: 14, gf: 0, ww: .86, wh: .66, wy: .5, rec: .9, frame: [.72, .74, .76], mull: 0, glass: [.03, .075, .1], refl: 1, brk: 0, lit: .5, cur: .2 }), lumeC: s({ k: K.Road, fh: 5, bay: 1, gf: 9 }),
  // 战前的巨楼：和 mega、megaB、curtain、curtainG 一样，只是夜里亮着
  megaL: s({ k: K.Mega, fh: 4.6, bay: 4.6, gf: 14, ww: .82, wh: .64, wy: .54, rec: .7, frame: [.2, .2, .21], mull: 1, glass: [.03, .045, .055], refl: .95, brk: .3, lit: .42, band: 13 }), megaBL: s({ k: K.Mega, fh: 4.8, bay: 3.2, gf: 16, ww: .66, wh: .74, wy: .52, rec: .9, frame: [.3, .3, .29], mull: 0, brk: .32, lit: .42, band: 16 }), curtainL: s({ k: K.Curtain, fh: 4, bay: 1.8, gf: 6, ww: .95, wh: .72, wy: .56, rec: .08, frame: [.36, .37, .38], mull: 0, glass: [.035, .055, .07], refl: 1, brk: .22, lit: .4, band: 15 }), curtainGL: s({ k: K.Curtain, fh: 4.1, bay: 2.1, gf: 7, ww: .96, wh: .76, wy: .55, rec: .08, frame: [.2, .22, .22], mull: 0, glass: [.03, .06, .055], refl: 1, brk: .22, lit: .4, band: 18 }),
  // 商业与低层
  shop: s({ k: K.Window, fh: 3.4, bay: 3.9, gf: 4, ww: .6, wh: .5, rec: .22, frame: [.35, .33, .3], mull: 2, brk: .5 }),
  house: s({ k: K.Window, fh: 3, bay: 3.2, ww: .38, wh: .45, wy: .55, rec: .14, frame: [.42, .3, .2], mull: 1, brk: .02, lit: .75, cur: .5 }),
  hotel: s({ k: K.Window, fh: 3.4, bay: 3.8, gf: 6, ww: .62, wh: .66, rec: .3, frame: [.25, .2, .12], mull: 1, brk: .01, lit: .7, cur: .5 }),
  suite: s({ k: K.Window, fh: 4.1, bay: 4, gf: 0, ww: .84, wh: .72, wy: .52, rec: .22, frame: [.3, .31, .32], mull: 1, brk: 0, lit: .7, cur: .45 }),
  panel: s({ k: K.Window, fh: 2.8, bay: 3.2, ww: .48, wh: .5, rec: .18, frame: [.62, .62, .6], mull: 1, brk: .01, lit: .6, cur: .5 }),
  slumflat: s({ k: K.Window, fh: 2.6, bay: 2.7, ww: .42, wh: .44, rec: .12, frame: [.3, .25, .2], mull: 1, brk: .12, lit: .6, cur: .55 }),
  shack: s({ k: K.Window, fh: 2.6, bay: 3.1, ww: .3, wh: .34, wy: .56, rec: .08, frame: [.3, .24, .18], mull: 0, brk: .1, lit: .5, cur: .6 }), castle: s({ k: K.Window, fh: 3.4, bay: 4.4, ww: .26, wh: .5, wy: .55, rec: .35, frame: [.4, .36, .3], mull: 1, brk: .6, lit: .3, cur: .1 }),
  plant: s({ k: K.Window, fh: 5.5, bay: 6, ww: .7, wh: .34, wy: .7, rec: .15, frame: [.25, .26, .25], mull: 4, brk: .5, lit: .5, cur: 0 }),
  // 废了两百年、窗户全空的楼（锦河市，561、587）：和前面同名的样式一样，只是没有玻璃、没有窗帘。住宅的名字照旧以 flat 开头，阳台和空调外机才画得出来
  flatE: s({ k: K.Window, fh: 3, bay: 3.4, ww: .52, wh: .5, rec: .3, frame: [.2, .2, .19], mull: 0, brk: 1.35, cur: .03 }), flatOldE: s({ k: K.Window, fh: 3.1, bay: 3.3, ww: .42, wh: .46, rec: .22, frame: [.24, .23, .21], mull: 1, brk: 1.35, cur: .03 }),
  officeE: s({ k: K.Window, fh: 3.9, bay: 3.6, gf: 5.2, ww: .72, wh: .56, rec: .5, frame: [.2, .2, .2], mull: 1, brk: 1.3, cur: 0 }), ribbonE: s({ k: K.Window, fh: 3.8, bay: 4.5, gf: 5.5, ww: 1, wh: .5, wy: .55, rec: .42, frame: [.22, .22, .22], mull: 2, brk: 1.3, cur: 0 }),
  gridE: s({ k: K.Window, fh: 4.2, bay: 4.2, gf: 6, ww: .78, wh: .76, wy: .5, rec: .95, frame: [.17, .17, .17], mull: 0, brk: 1.3, cur: 0 }), shaftE: s({ k: K.Window, fh: 4, bay: 2.8, gf: 6, ww: .56, wh: .82, wy: .5, rec: .7, frame: [.2, .2, .2], mull: 0, brk: 1.3, cur: 0 }),
  shopE: s({ k: K.Window, fh: 3.4, bay: 3.9, gf: 4, ww: .6, wh: .5, rec: .3, frame: [.28, .26, .24], mull: 1, brk: 1.35 }), podiumE: s({ k: K.Window, fh: 5.6, bay: 8.4, gf: 7.5, ww: .84, wh: .56, rec: .8, frame: [.2, .2, .2], mull: 2, brk: 1.3, cur: 0 }),
  // 结构
  frame: s({ k: K.Section, fh: 3.2, bay: 6.6, rec: 6 }), section: s({ k: K.Section, fh: 3.9, bay: 7.2, rec: 5 }), sectionBig: s({ k: K.Section, fh: 4.7, bay: 9.2, rec: 8 }),
  shed: s({ k: K.Shed, fh: 9, bay: 6 }), roof: s({ k: K.Roof, bay: 12, fh: 12 }), roofGarden: s({ k: K.Roof, bay: 10, fh: 10, band: 1 }),
  leaf: s({ k: K.Leaf }), crown: s({ k: K.Crown }), lamp: s({ k: K.Lamp, lit: 1 }), hive: s({ k: K.Hive }), yard: s({ k: K.Ground }),
  // 道路：fh = 车道宽，bay = 单向车道数，gf = 样式（0 干道、1 小路无标线、2 高架、3 铁路、4 人行横道、5 路口、6 土路）
  // 理想城：8 是磁悬浮道；pave 是人行区的大块复合板；seam 是嵌在构件里的光带，和 glow 一样发光，但不折算成灯
  lume2: s({ k: K.Road, fh: 4, bay: 1, gf: 8 }), lume6: s({ k: K.Road, fh: 4.33, bay: 3, gf: 8 }), lume8: s({ k: K.Road, fh: 3.75, bay: 4, gf: 8 }), lume12: s({ k: K.Road, fh: 4, bay: 6, gf: 8 }), pave: s({ k: K.Plain, fh: 3.2, bay: 6.4, band: 2 }), seam: s({ k: K.Glow }),
  road1: s({ k: K.Road, fh: 3.4, bay: 1, gf: 1 }), road2: s({ k: K.Road, fh: 3.4, bay: 1, gf: 0 }), road4: s({ k: K.Road, fh: 3.5, bay: 2, gf: 0 }), road6: s({ k: K.Road, fh: 3.6, bay: 3, gf: 0 }),
  /* 布格拉：旧沥青里嵌着充电导轨和计费线 */ wire2: s({ k: K.Road, fh: 3.5, bay: 2, gf: 10 }), wire3: s({ k: K.Road, fh: 3.6, bay: 3, gf: 10 }), wire4: s({ k: K.Road, fh: 3.7, bay: 4, gf: 10 }), wire6: s({ k: K.Road, fh: 4, bay: 6, gf: 10 }),
  road8: s({ k: K.Road, fh: 3.6, bay: 4, gf: 0 }), deck12: s({ k: K.Road, fh: 3.6, bay: 6, gf: 2 }), rail: s({ k: K.Road, fh: 1.5, bay: 1, gf: 3 }), zebra: s({ k: K.Road, fh: 3.5, bay: 2, gf: 4 }), junction: s({ k: K.Road, fh: 3.5, bay: 2, gf: 5 }), dirtroad: s({ k: K.Road, fh: 3, bay: 1, gf: 6 }), newroad: s({ k: K.Road, fh: 3.6, bay: 1, gf: 7 }),
  // 凯旋城的古典石楼：竖长的窗，底层高一截；marbleS 底层是一排拱廊铺面
  marble: s({ k: K.Window, fh: 3.7, bay: 3.3, ww: .36, wh: .58, wy: .5, rec: .3, frame: [.36, .33, .28], mull: 1, brk: 0, lit: .5, cur: .5 }), marbleS: s({ k: K.Window, fh: 3.7, bay: 3.3, gf: 4.9, ww: .36, wh: .58, wy: .5, rec: .3, frame: [.33, .28, .2], mull: 1, brk: 0, lit: .55, cur: .4 }),
  // 亚文特城：钢框的大板楼、机关楼的竖缝窗、厂房的大片钢格窗
  bunk: s({ k: K.Window, fh: 3, bay: 3.2, ww: .5, wh: .5, rec: .2, frame: [.22, .22, .22], mull: 1, brk: .02, lit: .55, cur: .4 }), slit: s({ k: K.Window, fh: 4, bay: 2.6, gf: 7, ww: .4, wh: .82, wy: .5, rec: .55, frame: [.16, .16, .17], mull: 0, brk: 0, lit: .5, cur: .1 }), forge: s({ k: K.Window, fh: 6, bay: 5.4, ww: .84, wh: .6, wy: .56, rec: .18, frame: [.2, .19, .18], mull: 5, brk: .05, lit: .5, cur: 0 }),
  // 理想城天街的店面：开到很晚的整排大玻璃，没有破窗、不拉窗帘
  mall: s({ k: K.Window, fh: 4, bay: 5, gf: 6.2, ww: .9, wh: .78, rec: .4, frame: [.6, .62, .64], mull: 2, brk: 0, lit: 1.6, cur: 0 }),
  /** 玉米楼：预制板拼的，一块板一个窗洞，窗洞深、排得密（530、550） */ corn: s({ k: K.Window, fh: 3, bay: 3, ww: .56, wh: .54, wy: .54, rec: .42, frame: [.6, .58, .53], mull: 1, brk: 0, lit: .62, cur: .5 }),
  /** 浇铸机浇的宿舍（亚文特城）：钢模一格一格脱出来的，窗洞深，一格一窗 */ cast: s({ k: K.Window, fh: 3, bay: 4, ww: .64, wh: .6, wy: .5, rec: .75, frame: [.2, .2, .2], mull: 1, brk: 0, lit: .5, cur: .45 }),
  /** 巨壁里侧的宿舍（巨石城）：常年有人住，窗子不破，开间宽、窗洞深 */ cell: s({ k: K.Window, fh: 4.1, bay: 4.2, ww: .6, wh: .5, wy: .52, rec: .5, frame: [.46, .43, .37], mull: 2, brk: 0, lit: .6, cur: .45 }),
} satisfies Record<string, Sty>;
export type StyName = keyof typeof STY;
export const STYN = Object.keys(STY) as StyName[];
export const SI = Object.fromEntries(STYN.map((n, i) => [n, i])) as Record<StyName, number>;
/** 打包成 RGBA32F 纹理：每个样式 5 个像素 */
export function styleTable(): Float32Array { const a = new Float32Array(STYN.length * 20); STYN.forEach((n, i) => { const q = STY[n]; a.set([q.k, q.fh, q.bay, q.gf, q.ww, q.wh, q.wy, q.rec, ...q.frame, q.mull, ...q.glass, q.refl, q.brk, q.lit, q.cur, q.band], i * 20); }); return a; }
