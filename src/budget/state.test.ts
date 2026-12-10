import { describe, expect, test } from 'bun:test';
import { CEILING_NEAR_PERCENT, budgetStatus } from './state';

describe('o status do teto', () => {
	test('o negativo vence o percentual, inclusive sem percentual', () => {
		expect(budgetStatus(-1, 110)).toBe('over');
		expect(budgetStatus(-1, 99)).toBe('over');
		expect(budgetStatus(-1, null)).toBe('over');
		expect(budgetStatus(0, 100)).toBe('near');
	});

	test('a fronteira do `near` é o percentual exato do limiar', () => {
		expect(CEILING_NEAR_PERCENT).toBe(90);
		expect(budgetStatus(6000, 90)).toBe('near');
		expect(budgetStatus(6000, 89)).toBe('ok');
		expect(budgetStatus(6000, 100)).toBe('near');
	});

	test('sem teto e sem gasto o status é `ok`, não `near`', () => {
		expect(budgetStatus(0, null)).toBe('ok');
		expect(budgetStatus(0, 0)).toBe('ok');
	});
});
