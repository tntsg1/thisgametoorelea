# 进程内存采样器：标准输入每行一组进程号，输出对应的私有内存（MB）。常驻一个进程，避免反复启动 PowerShell 占内存。
import ctypes, sys
from ctypes import wintypes as w
class PMC(ctypes.Structure):
    _fields_ = [('cb', w.DWORD), ('faults', w.DWORD)] + [(n, ctypes.c_size_t) for n in ('peakWs', 'ws', 'a', 'b', 'c', 'd', 'pagefile', 'peakPagefile', 'private')]
k = ctypes.WinDLL('kernel32'); k.OpenProcess.restype = w.HANDLE; k.OpenProcess.argtypes = [w.DWORD, w.BOOL, w.DWORD]; k.CloseHandle.argtypes = [w.HANDLE]
k.K32GetProcessMemoryInfo.argtypes = [w.HANDLE, ctypes.c_void_p, w.DWORD]
for line in sys.stdin:
    out = []
    for p in line.split():
        h = k.OpenProcess(0x1000, False, int(p)); m = PMC(); m.cb = ctypes.sizeof(m)
        ok = h and k.K32GetProcessMemoryInfo(h, ctypes.byref(m), m.cb); out.append(str(round(m.private / 1048576)) if ok else '0')
        if h: k.CloseHandle(h)
    print(' '.join(out), flush=True)
