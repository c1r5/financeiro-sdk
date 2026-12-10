import { describe, expect, test } from 'bun:test';
import { createRecurring, type Recurring } from '../recurring/recurring';
import { calculateSplit } from '../split/split';
import { bucket, dailyLimit, excess } from './daily';

const CREATED = '2026-01-01T00:00:00.000Z';

function salary(amount: number): Recurring {
	return createRecurring({
		id: 'rec_salary',
		createdAt: CREATED,
		name: 'Salary',
		category: 'salary',
		type: 'income',
		expectedAmount: amount,
		dueDay: 5,
		startsOn: '2020-01-01',
		accountId: 'acc_cash'
	});
}

describe('o balde', () => {
	test('usa o mesmo arredondamento do módulo de split', () => {
		const income = 1_000_000;
		const split = calculateSplit({
			recurrings: [salary(income)],
			forecasts: [],
			month: 12,
			year: 2026,
			split: { general: 70, debts: 20, reserve: 10 }
		});
		expect(bucket(income, 20)).toBe(split.debts);
		expect(bucket(income, 10)).toBe(split.reserve);
		expect(bucket(income, 20)).toBe(200_000);
		expect(bucket(income, 10)).toBe(100_000);
	});

	test('arredonda a metade para cima, não para baixo', () => {
		expect(bucket(5, 50)).toBe(3);
		expect(bucket(15, 10)).toBe(2);
		expect(bucket(0, 20)).toBe(0);
	});

	test('renda zero dá balde zero', () => {
		expect(bucket(0, 20)).toBe(0);
		expect(bucket(0, 10)).toBe(0);
	});
});

describe('o excesso', () => {
	test('é o que passou do teto e nunca negativo', () => {
		expect(excess(320_000, 200_000)).toBe(120_000);
		expect(excess(113_000, 100_000)).toBe(13_000);
		expect(excess(50_000, 200_000)).toBe(0);
		expect(excess(200_000, 200_000)).toBe(0);
	});
});

describe('o limite diário bruto', () => {
	test('a fixture da RFC-018 dá 4580 e não 4581', () => {
		// `floor(142000 / 31) = 4580,64`; arredondar daria 4581 e o teto do dia
		// gastaria mais do que a sobra do ciclo permite.
		expect(dailyLimit(142_000, 31)).toBe(4580);
		expect(Math.round(142_000 / 31)).toBe(4581);
	});

	test('trunca em vez de arredondar em qualquer sobra', () => {
		expect(dailyLimit(275_000, 31)).toBe(8870);
		expect(dailyLimit(275_000, 30)).toBe(9166);
		expect(dailyLimit(10, 3)).toBe(3);
	});

	test('sem sobra ou sem dias o limite é zero', () => {
		expect(dailyLimit(0, 31)).toBe(0);
		expect(dailyLimit(-1, 31)).toBe(0);
		expect(dailyLimit(142_000, 0)).toBe(0);
		expect(dailyLimit(142_000, -3)).toBe(0);
	});
});
