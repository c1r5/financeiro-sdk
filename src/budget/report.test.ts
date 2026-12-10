import { describe, expect, test } from 'bun:test';
import type { CategoryConsumption } from './consumption';
import { budgetSummary, budgetText } from './report';

function row(overrides: Partial<CategoryConsumption> = {}): CategoryConsumption {
	return {
		category: 'groceries',
		ceiling: 60000,
		spent: 30000,
		committed: 0,
		remaining: 30000,
		percent: 50,
		status: 'ok',
		...overrides
	};
}

describe('o total do teto', () => {
	test('soma teto, gasto e comprometido e herda o pior status', () => {
		const summary = budgetSummary([
			row(),
			row({ category: 'housing', ceiling: 200000, spent: 190000, remaining: 10000, percent: 95, status: 'near' }),
			row({ category: 'food', ceiling: 10000, spent: 12000, remaining: -2000, percent: 120, status: 'over' })
		]);
		expect(summary).toEqual({
			ceiling: 270000,
			spent: 232000,
			committed: 0,
			remaining: 38000,
			percent: 86,
			status: 'over'
		});
	});

	test('sem teto não há percentual e o status é `ok`', () => {
		expect(budgetSummary([])).toEqual({
			ceiling: 0,
			spent: 0,
			committed: 0,
			remaining: 0,
			percent: null,
			status: 'ok'
		});
	});

	test('teto zero com gasto fica `over` e o percentual é nulo', () => {
		expect(budgetSummary([row({ ceiling: 0, spent: 1, remaining: -1, percent: null, status: 'over' })])).toMatchObject({
			percent: null,
			status: 'over',
			remaining: -1
		});
	});
});

describe('o texto do teto', () => {
	test('escreve o total, uma linha por categoria e o que ficou sem teto', () => {
		const lines = budgetText({
			categories: [row(), row({ category: 'housing', ceiling: 200000, spent: 190000, remaining: 10000, percent: 95, status: 'near' })],
			unbudgeted: [
				{ category: 'pharmacy', amount: 3000 },
				{ category: 'leisure', amount: 5000 },
				{ category: 'pharmacy', amount: 2000 }
			]
		});
		expect(lines).toEqual([
			'total 260000 220000 0 40000 85 near',
			'category groceries 60000 30000 0 30000 50 ok',
			'category housing 200000 190000 0 10000 95 near',
			'unbudgeted leisure 5000',
			'unbudgeted pharmacy 5000'
		]);
	});

	test('o percentual nulo vira `-` e gasto zerado some das linhas sem teto', () => {
		const lines = budgetText({
			categories: [row({ ceiling: 0, spent: 0, remaining: 0, percent: null })],
			unbudgeted: [{ category: 'food', amount: 0 }]
		});
		expect(lines).toEqual(['total 0 0 0 0 - ok', 'category groceries 0 0 0 0 - ok']);
	});

	test('os itens do comprometido entram na linha da categoria', () => {
		const lines = budgetText({
			categories: [row({ spent: 52000, committed: 15000, remaining: -7000, percent: 87, status: 'over' })],
			unbudgeted: []
		});
		expect(lines[1]).toBe('category groceries 60000 52000 15000 -7000 87 over');
	});
});
