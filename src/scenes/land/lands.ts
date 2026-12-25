// 各省的城外：镜头在哪个范围里就打开哪个省的线路，线上跑什么车。加一个省：这里加一条，links.ts 接上它的数据。
export interface Land { id: string; /** 西、东、南、北 */ box: readonly [number, number, number, number]; /** 线路编号、几列、每秒几米 */ trains: readonly (readonly [string, number, number])[]; /** 线路编号、车队间隔（米）、一队最多几辆、每秒几米 */ convoys: readonly (readonly [string, number, number, number])[] }
export const LANDS: readonly Land[] = [
  { id: 'hegu', box: [102, 116, 29, 41], trains: [['rail_n', 4, 17], ['rail_w', 9, 17]], convoys: [['hwy_w', 6500, 4, 14], ['hwy_l', 9000, 4, 14], ['road_g', 15000, 3, 11], ['road_lj', 12000, 2, 8]] },
  { id: 'haiya', box: [104.3, 118, 19.4, 25.9], trains: [['hy_rail', 8, 17]], convoys: [['hy_rd_ab', 7000, 3, 14], ['hy_rd_la', 14000, 3, 14], ['hy_rd_co', 17000, 2, 14], ['hy_rd_sf', 12000, 4, 9]] },
  { id: 'baiyue', box: [98, 108.2, -3.2, 7.2], trains: [], convoys: [['by_rd_yh', 2600, 2, 11]] },
];
