import { expect, test } from 'bun:test';
import { DomainError } from '../ledger/domain/error';
import {
	CATEGORIES,
	addCategory,
	categoriesByFlow,
	isDebt,
	listCategories,
	removeCategory,
	renameCategory
} from './catalog';

function capture(run: () => unknown): DomainError {
	try {
		run();
	} catch (error) {
		if (error instanceof DomainError) return error;
		throw error;
	}
	throw new Error('esperava DomainError');
}

test('o catálogo é dado: gifts entra, some sem uso, recusa teto e nome reservado', () => {
	expect(isDebt('debt')).toBe(true);
	expect(isDebt('taxes')).toBe(true);
	expect(isDebt('food')).toBe(false);
	expect(isDebt(undefined)).toBe(false);
	expect(CATEGORIES).toHaveLength(20);
	expect(CATEGORIES.every((category) => category.builtin)).toBe(true);
	expect(CATEGORIES.some((c) => 'label' in c)).toBe(false);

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

	const withGifts = addCategory(CATEGORIES, { value: 'gifts', flow: ['expense'] });
	expect(listCategories(withGifts).map((c) => c.value)).toContain('gifts');
	expect(withGifts.find((c) => c.value === 'gifts')?.builtin).toBe(false);

	expect(capture(() => removeCategory(withGifts, 'gifts', { transactions: 0, recurrings: 0, forecasts: 0, budgets: 1 })).code).toBe(
		'category_in_use'
	);
	expect(capture(() => removeCategory(withGifts, 'gifts', { transactions: 1, recurrings: 0, forecasts: 0, budgets: 0 })).code).toBe(
		'category_in_use'
	);
	expect(removeCategory(withGifts, 'gifts', { transactions: 0, recurrings: 0, forecasts: 0, budgets: 0 }).some((c) => c.value === 'gifts')).toBe(
		false
	);

	const renamed = renameCategory(withGifts, 'gifts', 'presents');
	expect(renamed.rename).toEqual({ from: 'gifts', to: 'presents' });
	expect(renamed.catalog.some((c) => c.value === 'presents')).toBe(true);
	expect(renamed.catalog.some((c) => c.value === 'gifts')).toBe(false);

	expect(capture(() => addCategory(CATEGORIES, { value: 'salary', flow: ['income'] })).code).toBe('invalid_category');
	expect(capture(() => addCategory(CATEGORIES, { value: 'transfer', flow: [] })).code).toBe('invalid_category');
	expect(capture(() => removeCategory(CATEGORIES, 'food', { transactions: 0, recurrings: 0, forecasts: 0, budgets: 0 })).code).toBe(
		'category_in_use'
	);
});

test('label opcional entra no catálogo, sobrevive ao rename e pode ser trocada', () => {
	const withLabel = addCategory(CATEGORIES, { value: 'presents', label: 'Presentes', flow: ['expense'] });
	const added = withLabel.find((c) => c.value === 'presents');
	expect(added?.label).toBe('Presentes');
	expect(added?.builtin).toBe(false);
	expect(added?.group).toBeUndefined();
	expect(listCategories(withLabel).find((c) => c.value === 'presents')?.label).toBe('Presentes');

	const renamed = renameCategory(withLabel, 'presents', 'gifts');
	expect(renamed.catalog.find((c) => c.value === 'gifts')?.label).toBe('Presentes');

	const relabeled = renameCategory(withLabel, 'presents', 'gifts', 'Presentes dados');
	expect(relabeled.catalog.find((c) => c.value === 'gifts')?.label).toBe('Presentes dados');

	expect(capture(() => addCategory(CATEGORIES, { value: 'Gifts', flow: ['expense'] })).code).toBe('invalid_category');
	expect(capture(() => addCategory(CATEGORIES, { value: 'g', flow: ['expense'] })).code).toBe('invalid_category');
	expect(capture(() => addCategory(CATEGORIES, { value: 'gifts-', flow: ['expense'] })).code).toBe('invalid_category');
	expect(capture(() => addCategory(CATEGORIES, { value: 'gifts', label: '   ', flow: ['expense'] })).code).toBe(
		'invalid_category'
	);
	expect(capture(() => addCategory(CATEGORIES, { value: 'gifts', label: 'x'.repeat(61), flow: ['expense'] })).code).toBe(
		'invalid_category'
	);
	expect(capture(() => renameCategory(withLabel, 'presents', 'presents')).code).toBe('invalid_category');
});
