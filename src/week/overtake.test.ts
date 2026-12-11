import { describe, expect, test } from 'bun:test';
import { CEILING_NEAR_PERCENT } from '../budget/state';
import { WEEKLY_THRESHOLD, overtakeRule } from './overtake';

describe('a regra da sobra', () => {
	test('o teto diário padrão é R$ 70', () => {
		expect(WEEKLY_THRESHOLD).toBe(7000);
	});

	test('sem excesso a semana seguinte mantém a capacidade e a média é diária', () => {
		expect(overtakeRule({ spent: 30000, days: 7, dailyLimitNet: 10000 })).toEqual({
			average: 4286,
			overage: 0,
			nextWeekCap: 70000,
			status: 'ok'
		});
	});

	test('o excesso sobre o teto vira desconto na capacidade seguinte', () => {
		expect(overtakeRule({ spent: 63000, days: 7, dailyLimitNet: 10000 })).toEqual({
			average: 9000,
			overage: 14000,
			nextWeekCap: 56000,
			status: 'near'
		});
	});

	test('o excesso maior que a semana seguinte zera a capacidade, sem ficar negativa', () => {
		expect(overtakeRule({ spent: 220000, days: 7, dailyLimitNet: 16000 })).toEqual({
			average: 31429,
			overage: 171000,
			nextWeekCap: 0,
			status: 'over'
		});
	});

	test('o `near` é a fronteira exata da constante do teto', () => {
		const dailyLimitNet = 10000;
		// Capacidade de 70000: 63000 é 90%, 62299 é 89%.
		expect(overtakeRule({ spent: 63000, days: 7, dailyLimitNet }).status).toBe('near');
		expect(CEILING_NEAR_PERCENT).toBe(90);
		expect(overtakeRule({ spent: 62299, days: 7, dailyLimitNet }).status).toBe('ok');
	});

	test('estourar a capacidade é `over`, mesmo sem ter passado do teto diário', () => {
		// Capacidade 70000 com gasto 72000: o excesso de 23000 sobre o teto diário
		// não zera a semana seguinte, mas o saldo já ficou negativo.
		expect(overtakeRule({ spent: 72000, days: 7, dailyLimitNet: 10000 })).toEqual({
			average: 10286,
			overage: 23000,
			nextWeekCap: 47000,
			status: 'over'
		});
	});

	test('o teto personalizado entra no excesso, não no status', () => {
		const input = { spent: 30000, days: 7, dailyLimitNet: 10000, threshold: 3000 };
		expect(overtakeRule(input)).toEqual({
			average: 4286,
			overage: 9000,
			nextWeekCap: 61000,
			status: 'ok'
		});
	});

	test('o comprometido move o saldo e o status, nunca a média nem o excesso', () => {
		// Capacidade 6664: 6000 é 90% exato, então o `near` vem do percentual e
		// não do comprometido.
		const base = { spent: 6000, days: 7, dailyLimitNet: 952 };
		expect(overtakeRule(base)).toEqual({
			average: 857,
			overage: 0,
			nextWeekCap: 6664,
			status: 'near'
		});
		// Comprometido de 664 leva o saldo a zero e o status continua `near`.
		expect(overtakeRule({ ...base, committed: 664 })).toEqual({
			average: 857,
			overage: 0,
			nextWeekCap: 6664,
			status: 'near'
		});
		// Um centavo a mais derruba o saldo para -1 e vira `over`.
		expect(overtakeRule({ ...base, committed: 665 })).toEqual({
			average: 857,
			overage: 0,
			nextWeekCap: 6664,
			status: 'over'
		});
	});

	test('o comprometido sozinho estoura a capacidade sem mexer nos números do gasto', () => {
		expect(
			overtakeRule({ spent: 0, days: 7, dailyLimitNet: 10000, committed: 70001 })
		).toEqual({
			average: 0,
			overage: 0,
			nextWeekCap: 70000,
			status: 'over'
		});
		// Na borda exata o saldo é zero e o status fica `ok`.
		expect(
			overtakeRule({ spent: 0, days: 7, dailyLimitNet: 10000, committed: 70000 }).status
		).toBe('ok');
	});

	test('`committed` ausente e zero dão o mesmo resultado', () => {
		expect(overtakeRule({ spent: 30000, days: 7, dailyLimitNet: 10000, committed: 0 })).toEqual(
			overtakeRule({ spent: 30000, days: 7, dailyLimitNet: 10000 })
		);
		expect(overtakeRule({ spent: 0, days: 7, dailyLimitNet: 0, committed: 0 })).toEqual(
			overtakeRule({ spent: 0, days: 7, dailyLimitNet: 0 })
		);
	});

	test('sem limite líquido não há percentual nem status `near`', () => {
		expect(overtakeRule({ spent: 0, days: 7, dailyLimitNet: 0 })).toEqual({
			average: 0,
			overage: 0,
			nextWeekCap: 0,
			status: 'ok'
		});
		expect(overtakeRule({ spent: 1, days: 7, dailyLimitNet: 0 })).toEqual({
			average: 0,
			overage: 0,
			nextWeekCap: 0,
			status: 'over'
		});
	});

	test('a janela vazia não divide por zero e a média é zero', () => {
		// Com `days` zero a capacidade também é zero, então todo gasto deixa o
		// saldo negativo e a semana seguinte perde o valor gasto.
		expect(overtakeRule({ spent: 5000, days: 0, dailyLimitNet: 10000 })).toEqual({
			average: 0,
			overage: 5000,
			nextWeekCap: 65000,
			status: 'over'
		});
		expect(overtakeRule({ spent: 0, days: 0, dailyLimitNet: 10000 }).status).toBe('ok');
	});
});
