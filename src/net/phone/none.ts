// 手机网页里没有的东西的替身：三维展台和要键盘鼠标的游戏。打包时顶替真的文件，几兆的模型就不会带进去。
export const has = () => false, display = async () => undefined, closeUp = () => {}, hide = () => {}, shown = () => false, current = () => undefined;
const no = class { constructor() { throw Error('手机上没有这款游戏'); } }; export const Island = no, Zone = no, Ideal = no, Five = no;
/** 地图资料卡里的“进楼看内部”：手机上没有，一律当作没有剖面 */ export const inside = () => undefined;
