import assert from 'node:assert/strict';
import test from 'node:test';
import { LIFT, SHELL_H } from '../../src/engine/shared.ts';

test('远处水面朝镜头挪的距离小于云的高度，从太空看海上才有云', () => { for (const i of [0, 1]) assert.ok(LIFT[i] < SHELL_H[i] * .8, `第 ${i} 档 ${LIFT[i]} 米`); });
