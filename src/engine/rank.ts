// 后台任务排先后
/** 城市规划（十几万条建筑记录）在每个用到它的 Worker 里各占约 130 MB，所以只让前几个 Worker 碰它 */
export const FEW = 3, HEAVY = /^(scenes|vault):|^earth:lamps$/;
/** 前几个 Worker 里有几个优先做楼房和楼层，不让地块占满：否则地面早就铺好了，楼迟迟不出来 */
const BUILD = 2;
export const rank = (q: { task: string; pri: number | (() => number) }, w: number) => { const p = typeof q.pri === 'number' ? q.pri : q.pri(); return p + (w < BUILD && p >= 0 && HEAVY.test(q.task) ? 1000 : 0); };
