import { store } from './dom.ts';
/** 动画默认开着，不跟着系统的“减少动画”走（用户的电脑关了系统特效，但要看这里的动画）。想关的人在端点云的“更多”里关，记在这台电脑上。样式里用 .still 判断 */
let off = store.get('still', false); const mark = () => { if (typeof document !== 'undefined') document.documentElement.classList.toggle('still', off); };
export const calm = () => off;
export const setCalm = (v: boolean) => { off = v; store.set('still', v); mark(); };
mark();
