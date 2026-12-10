import { describe, expect, test } from 'bun:test';
import { sweepAmount } from './sweep';

describe('a varredura da sobra', () => {
	test('leva só o que passa do teto base', () => {
		expect(sweepAmount(20000, 60000)).toBe(0);
		expect(sweepAmount(80000, 60000)).toBe(20000);
	});

	test('estouro e sobra exata no teto não varrem nada', () => {
		expect(sweepAmount(-2000, 60000)).toBe(0);
		expect(sweepAmount(0, 60000)).toBe(0);
		expect(sweepAmount(60000, 60000)).toBe(0);
	});

	test('teto base zero varre o carry positivo inteiro', () => {
		expect(sweepAmount(15000, 0)).toBe(15000);
	});
});
