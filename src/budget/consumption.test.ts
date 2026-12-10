import { describe, expect, test } from 'bun:test';
import type { BandCommitment, BandExpense } from '../band/collect';
import { categoryConsumption, unbudgetedCategories, type CategoryBudget } from './consumption';

function ceiling(category: CategoryBudget['category'], amount: number): CategoryBudget {
	return { category, ceiling: amount };
}

describe('o consumo por categoria', () => {
	test('as cinco fixtures da issue', () => {
		const spent = (amount: number) => [{ category: 'groceries' as const, amount }];
		const over = categoryConsumption([ceiling('groceries', 60000)], spent(66000), [])[0];
		expect(over).toEqual({
			category: 'groceries',
			ceiling: 60000,
			spent: 66000,
			committed: 0,
			remaining: -6000,
			percent: 110,
			status: 'over'
		});

		const near = categoryConsumption([ceiling('groceries', 60000)], spent(55000), [])[0];
		expect(near).toMatchObject({ remaining: 5000, percent: 92, status: 'near' });

		const ok = categoryConsumption([ceiling('groceries', 60000)], spent(30000), [])[0];
		expect(ok).toMatchObject({ remaining: 30000, percent: 50, status: 'ok' });

		const zero = categoryConsumption([ceiling('groceries', 0)], spent(1), [])[0];
		expect(zero).toMatchObject({ remaining: -1, percent: null, status: 'over' });

		const negative = categoryConsumption(
			[ceiling('groceries', 60000)],
			spent(66000),
			[{ category: 'groceries', amount: 25000 }]
		)[0];
		expect(negative).toMatchObject({ remaining: -31000, percent: 110, status: 'over' });
	});

	test('exatamente 90% é `near`, e o percentual arredonda antes de decidir', () => {
		const at = (amount: number) =>
			categoryConsumption([ceiling('groceries', 60000)], [{ category: 'groceries', amount }], [])[0];
		expect(at(54000)).toMatchObject({ percent: 90, status: 'near' });
		// 89,998% arredonda para 90 e também conta como `near`.
		expect(at(53999)).toMatchObject({ percent: 90, status: 'near' });
		expect(at(53399)).toMatchObject({ percent: 89, status: 'ok' });
	});

	test('teto sem gasto sai com zero e percentual zero', () => {
		expect(categoryConsumption([ceiling('housing', 200000)], [], [])).toEqual([
			{
				category: 'housing',
				ceiling: 200000,
				spent: 0,
				committed: 0,
				remaining: 200000,
				percent: 0,
				status: 'ok'
			}
		]);
	});

	test('soma as linhas por categoria e ordena pelo id', () => {
		const consumed = categoryConsumption(
			[ceiling('housing', 200000), ceiling('food', 30000)],
			[
				{ category: 'food', amount: 10000 },
				{ category: 'housing', amount: 150000 },
				{ category: 'food', amount: 5000 }
			],
			[{ category: 'housing', amount: 15000 }]
		);
		expect(consumed.map((row) => row.category)).toEqual(['food', 'housing']);
		expect(consumed[0]).toMatchObject({ spent: 15000, percent: 50 });
		expect(consumed[1]).toMatchObject({
			spent: 150000,
			committed: 15000,
			remaining: 35000,
			percent: 75,
			status: 'ok'
		});
	});

	test('aceita as linhas da faixa sem reembalar', () => {
		const expenses: BandExpense[] = [
			{ date: '2026-12-10', description: 'Market', amount: 52000, category: 'groceries', source: 'transaction', id: 'txn_1' }
		];
		const commitments: BandCommitment[] = [
			{ date: '2026-12-25', name: 'Groceries', amount: 15000, category: 'groceries', source: 'recurring', id: 'rec_1' }
		];
		const [row] = categoryConsumption([ceiling('groceries', 60000)], expenses, commitments);
		expect(row).toMatchObject({ spent: 52000, committed: 15000, remaining: -7000, percent: 87, status: 'over' });
	});

	test('a ordem do teto não depende da ordem de entrada', () => {
		const ceilings = [ceiling('leisure', 1), ceiling('education', 2), ceiling('food', 3)];
		expect(categoryConsumption(ceilings, [], []).map((row) => row.category)).toEqual([
			'education',
			'food',
			'leisure'
		]);
	});
});

describe('as categorias sem teto', () => {
	test('devolve só as linhas que não têm teto', () => {
		const spent = [
			{ category: 'groceries' as const, amount: 5000 },
			{ category: 'pharmacy' as const, amount: 3000 },
			{ category: 'food' as const, amount: 1000 }
		];
		expect(unbudgetedCategories(spent, [ceiling('groceries', 60000)])).toEqual([
			{ category: 'pharmacy', amount: 3000 },
			{ category: 'food', amount: 1000 }
		]);
	});

	test('sem categoria com teto, tudo fica sem teto', () => {
		const spent = [{ category: 'food' as const, amount: 1000 }];
		expect(unbudgetedCategories(spent, [])).toEqual(spent);
	});

	test('com teto para tudo, nada fica sem teto', () => {
		const spent = [{ category: 'food' as const, amount: 1000 }];
		expect(unbudgetedCategories(spent, [ceiling('food', 5000)])).toEqual([]);
	});
});
