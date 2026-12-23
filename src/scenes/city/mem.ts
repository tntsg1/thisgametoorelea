// 数组内存当场归还。脚本引擎要等一次大回收才释放丢掉的数组，后台线程里这些数组会越堆越多，把峰值推高几十兆。
/** 立刻把这块内存还回去；之后再读这个数组只会得到空数组。旧浏览器没有 transfer，就等垃圾回收 */
export const release = (a: ArrayBufferView): void => { (a.buffer as ArrayBuffer & { transfer?(n: number): ArrayBuffer }).transfer?.(0); };
let BIN: ArrayBufferView[] = [];
/** 先记下，等这一块做完再还：正在做的这一块可能还拿着它 */
export const discard = (...a: ArrayBufferView[]): void => { BIN.push(...a); };
/** 过时的大件（一处场地别的章的布局）：隔这么多个任务还没人用就扔。翻时间线时不会每翻一章就多留一份 */
const IDLE = 150, OLD = new Set<Kept>(); let tick = 0;
export interface Kept { at: number; drop(): void }
/** 标成过时；又用到了就 revive */
export const retire = (k: Kept): void => { k.at = tick; OLD.add(k); };
export const revive = (k: Kept): void => { OLD.delete(k); };
/** 每个任务开头调用一次，归还上一个任务丢掉的 */
export const sweep = (): void => { tick++; if (tick % 16 === 0) for (const k of OLD) if (tick - k.at > IDLE) { OLD.delete(k); k.drop(); } if (!BIN.length) return; for (const a of BIN) release(a); BIN = []; };
