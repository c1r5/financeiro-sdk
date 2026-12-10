import { expect, test } from 'bun:test';
import { CATEGORIES, categoriesByFlow, isDebt } from './catalog';

test('o catálogo separa fluxo e dívida', () => {
	expect(isDebt('debt')).toBe(true);
	expect(isDebt('taxes')).toBe(true);
	expect(isDebt('food')).toBe(false);
	expect(isDebt(undefined)).toBe(false);

	const transfer = CATEGORIES.find((c) => c.value === 'transfer');
	const creditCard = CATEGORIES.find((c) => c.value === 'credit-card');
	expect(transfer?.flow).toEqual([]);
	expect(creditCard?.flow).toEqual([]);

	expect(categoriesByFlow('income').map((c) => c.value)).toEqual([
		'salary',
		'freelance',
		'earnings',
		'other'
	]);
	expect(categoriesByFlow('expense').some((c) => c.value === 'food')).toBe(true);
	expect(categoriesByFlow('expense').some((c) => c.value === 'transfer')).toBe(false);
	expect(CATEGORIES.some((c) => 'label' in c)).toBe(false);
});
