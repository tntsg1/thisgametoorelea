// 两个地方之间的关系怎么说：[从甲看乙, 从乙看甲]。地图的资料卡和端点云的百科共用
export const REL: Record<string, [string, string]> = { west_of: ['在它西边', '在它东边'], east_of: ['在它东边', '在它西边'], north_of: ['在它北边', '在它南边'], south_of: ['在它南边', '在它北边'], adjacent: ['相邻', '相邻'], inside: ['所在地', '内部'], connected_by: ['相通', '相通'], under: ['上方', '下方'], above: ['下方', '上方'], distance: ['距离已知', '距离已知'] };
