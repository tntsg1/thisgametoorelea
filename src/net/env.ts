// 端点云现在在哪里打开：地图里，还是单独做成的手机网页（tools/net_phone.mjs 打包时把 __PHONE__ 换成 true）。
declare const __PHONE__: boolean;
export const PHONE: boolean = typeof __PHONE__ !== 'undefined' && __PHONE__;
/** 要靠三维地图或模型展台才能用的东西：手机网页里不放 */
export const pc = <T>(f: () => T): T | '' => PHONE ? '' : f();
/** 说明文字：电脑上用鼠标，手机上用手指，两边说法不同 */
export const tap = (map: string, phone: string) => PHONE ? phone : map;
/** “在地图上看”：手机网页没有三维地图，改成在首页的地球上标出来 */
export const SEE = PHONE ? '在地球上看' : '在地图上看';
