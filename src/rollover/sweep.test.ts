import { describe, expect, test } from 'bun:test';
import { rolloverSweepAmount, sweepAmount } from './sweep';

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

describe('a varredura do rollover da RFC-009', () => {
	test('leva toda a sobra positiva do ciclo fechado', () => {
		expect(rolloverSweepAmount(13000)).toBe(13000);
		expect(rolloverSweepAmount(0)).toBe(0);
		expect(rolloverSweepAmount(-2000)).toBe(0);
	});
});
