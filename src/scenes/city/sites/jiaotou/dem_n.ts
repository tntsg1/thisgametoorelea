// 真实地形，由 tools/dem.mjs 生成：--site=ll:81.19,16.18 --box=5900,-4200,6900,-3200 --step=125
import { relief } from '../../site.ts';
export const dem = relief({ x0: 5900, z0: -4200, step: 125, nx: 9, data: 'JwAZABMACwAHAAcACgAMAA0AUwA7ACcAGAAXABIAGQAaABcAjwB5AFkARgBAAC0AJwAeABwAygC4AKcAiQB7AGoARwAfABUA2ADUAMwAvQCrAJcAcAAqAA0AxgDTANIAzgDMAMUApABgADwAogDGAMwAzADRANIAxQCYAHQAfACuALwAwgDJANAAzQCzAJMAZQCSAKMAqwC1AL8AwwC9AKcA' });
