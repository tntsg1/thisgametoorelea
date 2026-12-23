// 数组内存当场归还。脚本引擎要等一次大回收才释放丢掉的数组，后台线程里这些数组会越堆越多，把峰值推高几十兆。
/** 立刻把这块内存还回去；之后再读这个数组只会得到空数组。旧浏览器没有 transfer，就等垃圾回收 */
export const release = (a: ArrayBufferView): void => { (a.buffer as ArrayBuffer & { transfer?(n: number): ArrayBuffer }).transfer?.(0); };
let BIN: ArrayBufferView[] = [];
/** 先记下，等这一块做完再还：正在做的这一块可能还拿着它 */
export const discard = (...a: ArrayBufferView[]): void => { BIN.push(...a); };
/** 每个任务开头调用一次，归还上一个任务丢掉的 */
export const sweep = (): void => { if (!BIN.length) return; for (const a of BIN) release(a); BIN = []; };
