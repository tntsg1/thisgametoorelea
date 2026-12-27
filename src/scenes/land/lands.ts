// 各省的城外：镜头在哪个范围里就打开哪一片的线路，线上跑什么车。加一个省：这里加一条，links.ts 接上它的数据。
// 相邻两片的范围要叠上一截：镜头出了这一片才换，两片都有的线路留着不重画。
export interface Land { id: string; /** 西、东、南、北 */ box: readonly [number, number, number, number]; /** 线路编号、几列、每秒几米 */ trains: readonly (readonly [string, number, number])[]; /** 线路编号、车队间隔（米）、一队最多几辆、每秒几米 */ convoys: readonly (readonly [string, number, number, number])[] }
/** 南下铁路穿过三个省，三处写一样的 */ const SOUTH = ['hy_rail', 16, 17] as const;
/** 雄狮城出去的三条，河谷和落霞两处写一样的 */ const WEST = [['rail_x', 14, 17], ['lx_rail_w', 6, 17], ['lx_rail_s', 22, 17]] as const, XHWY = ['hwy_x', 15000, 4, 14] as const;
export const LANDS: readonly Land[] = [
  { id: 'hegu', box: [102, 116, 29, 41], trains: [['rail_n', 4, 17], ['rail_w', 9, 17], SOUTH, ...WEST], convoys: [XHWY, ['hwy_w', 6500, 4, 14], ['hwy_l', 9000, 4, 14], ['road_g', 15000, 3, 11], ['road_lj', 12000, 2, 8]] },
  { id: 'haiya', box: [104.3, 118, 19.4, 25.9], trains: [SOUTH], convoys: [['hy_rd_ab', 7000, 3, 14], ['hy_rd_la', 14000, 3, 14], ['hy_rd_co', 17000, 2, 14], ['hy_rd_sf', 12000, 4, 9]] },
  { id: 'jinchuan', box: [103.6, 112.4, 25.4, 29.6], trains: [SOUTH], convoys: [['jc_rd_cx', 9000, 2, 9], ['jc_rd_cj', 16000, 2, 9], ['jc_rd_xq', 14000, 2, 9], ['jc_rd_qm', 11000, 4, 11], ['jc_rd_mw', 13000, 4, 11]] },
  { id: 'luoxia', box: [84, 104.5, 20.5, 42], trains: [...WEST, ['lx_rail_b', 3, 17]], convoys: [XHWY] },
  { id: 'poluo', box: [71.5, 78, 17.5, 21.5], trains: [['pl_rail_a', 5, 14], ['pl_rail_c', 4, 14]], convoys: [] },
  { id: 'baiyue', box: [98, 108.2, -3.2, 7.2], trains: [], convoys: [] },
];
