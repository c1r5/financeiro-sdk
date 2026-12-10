import { describe, expect, test } from 'bun:test';
import { netLimit } from './net';

describe('o limite diário líquido', () => {
	test('a fixture da RFC-018 desconta dívida e aporte e dá 4580', () => {
		const result = netLimit({
			remaining: 275_000,
			debtsExcess: 120_000,
			reserveExcess: 13_000,
			daysRemaining: 31
		});
		expect(result.netRemaining).toBe(142_000);
		expect(result.dailyLimitNet).toBe(4580);
	});

	test('sem excesso o líquido é igual à sobra bruta', () => {
		const result = netLimit({
			remaining: 500_000,
			debtsExcess: 0,
			reserveExcess: 0,
			daysRemaining: 21
		});
		expect(result).toEqual({ netRemaining: 500_000, dailyLimitNet: 23_809 });
	});

	test('excesso maior que a sobra zera o líquido, nunca negativo', () => {
		const result = netLimit({
			remaining: 70_000,
			debtsExcess: 180_000,
			reserveExcess: 0,
			daysRemaining: 31
		});
		expect(result).toEqual({ netRemaining: 0, dailyLimitNet: 0 });
	});

	test('sobra já negativa continua zerada', () => {
		const result = netLimit({
			remaining: -80_000,
			debtsExcess: 0,
			reserveExcess: 0,
			daysRemaining: 17
		});
		expect(result).toEqual({ netRemaining: 0, dailyLimitNet: 0 });
	});

	test('sem dias restantes o limite do dia é zero e a sobra continua', () => {
		const result = netLimit({
			remaining: 142_000,
			debtsExcess: 0,
			reserveExcess: 0,
			daysRemaining: 0
		});
		expect(result).toEqual({ netRemaining: 142_000, dailyLimitNet: 0 });
	});
});
