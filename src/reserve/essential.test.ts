import { describe, expect, test } from 'bun:test';
import { expectEqual } from '../__fixtures__/expect';
import {
	cardBasis,
	cashBasis,
	essentialScenarios,
	recurringPayment,
	threeCycles
} from '../__fixtures__/reserve/scenarios';
import type { TransactionCategory } from '../ledger/domain/transaction';
import { recordEntry } from '../ledger/domain/record-entry';
import { DomainError } from '../ledger/domain/error';
import { ESSENTIAL_CATEGORIES, essentialMonthly } from './essential';

function captureDomainError(run: () => unknown): DomainError {
	try {
		run();
	} catch (error) {
		if (!(error instanceof DomainError)) throw new Error(`não é DomainError: ${String(error)}`);
		return error;
	}
	throw new Error('esperava um DomainError');
}

describe('as categorias essenciais', () => {
	test('seguem a ordem da RFC-012 em ids do SDK', () => {
		expect([...ESSENTIAL_CATEGORIES]).toEqual([
			'housing',
			'utilities',
			'groceries',
			'food',
			'transport',
			'health',
			'pharmacy',
			'education'
		]);
	});
});

describe('o custo essencial mensal', () => {
	test('três ciclos com 230000, 240000 e 250000 dão a média de 240000', () => {
		const result = essentialMonthly(threeCycles);
		expectEqual(
			{
				essentialMonthly: result.essentialMonthly,
				perCategory: result.perCategory,
				cycles: result.cycles
			},
			threeCycles.expected,
			threeCycles.name
		);
		expect(result.perCycle).toEqual([
			{ start: '2026-09-05', end: '2026-10-04', spent: 230000 },
			{ start: '2026-10-05', end: '2026-11-04', spent: 240000 },
			{ start: '2026-11-05', end: '2026-12-04', spent: 250000 }
		]);
	});

	test('as médias por categoria desta fixture fecham a média do total', () => {
		const result = essentialMonthly(threeCycles);
		const sum = result.perCategory.reduce((total, row) => total + row.average, 0);
		expect(sum).toBe(result.essentialMonthly);
		expect(result.perCategory.map((row) => row.category)).toEqual([...ESSENTIAL_CATEGORIES]);
	});

	test('a recorrência paga entra uma vez, pelo valor real do lançamento', () => {
		const result = essentialMonthly(recurringPayment);
		expectEqual(
			{
				essentialMonthly: result.essentialMonthly,
				perCategory: result.perCategory,
				cycles: result.cycles
			},
			recurringPayment.expected,
			recurringPayment.name
		);
		// 200000 do esperado e 390000 da soma bruta ficam de fora.
		expect(result.essentialMonthly).toBe(190000);
	});

	test('as fixtures batem cenário a cenário', () => {
		const differences: string[] = [];
		for (const scenario of essentialScenarios) {
			const result = essentialMonthly(scenario);
			try {
				expectEqual(
					{
						essentialMonthly: result.essentialMonthly,
						perCategory: result.perCategory,
						cycles: result.cycles
					},
					scenario.expected,
					scenario.name
				);
			} catch (failure) {
				differences.push((failure as Error).message);
			}
		}
		expect(differences).toEqual([]);
	});

	test('a base é a mesma coisa que a faixa vê, cartão incluído ou não', () => {
		// A fatura paga não entra: a compra conta uma vez, pela competência.
		expect(essentialMonthly(cardBasis).essentialMonthly).toBe(45000);
		expect(essentialMonthly(cashBasis).essentialMonthly).toBe(0);
	});

	test('categoria fora do conjunto essencial não entra na base', () => {
		const withLeisure = {
			...threeCycles,
			transactions: [
				...threeCycles.transactions,
				recordEntry({
					id: 'txn_leisure',
					createdAt: '2026-09-01T09:00:00.000Z',
					date: '2026-09-12',
					description: 'Cinema',
					type: 'expense',
					amount: 99999,
					category: 'leisure',
					accountId: 'acc_checking'
				})
			]
		};
		expect(essentialMonthly(withLeisure).essentialMonthly).toBe(240000);
	});

	test('sem ciclo fechado não há base e as categorias saem zeradas', () => {
		const result = essentialMonthly({ ...threeCycles, closedCycles: [] });
		expect(result.essentialMonthly).toBe(0);
		expect(result.cycles).toEqual([]);
		expect(result.perCycle).toEqual([]);
		expect(result.perCategory.map((row) => row.category)).toEqual([...ESSENTIAL_CATEGORIES]);
		expect(result.perCategory.every((row) => row.average === 0)).toBe(true);
	});

	test('ciclo sem despesa essencial conta zero e continua na lista de ciclos', () => {
		const result = essentialMonthly({
			...threeCycles,
			closedCycles: [{ start: '2026-12-05', end: '2027-01-04' }]
		});
		expect(result.essentialMonthly).toBe(0);
		expect(result.cycles).toEqual(['2026-12-05..2027-01-04']);
	});

	test('`categories` restringe o recorte e mantém a ordem da RFC', () => {
		const result = essentialMonthly({ ...threeCycles, categories: ['transport', 'housing'] });
		expect(result.perCategory).toEqual([
			{ category: 'housing', average: 153333 },
			{ category: 'transport', average: 30000 }
		]);
		expect(result.essentialMonthly).toBe(183333);
	});

	test('uma categoria de saída fora da RFC pode ser pedida e entra no fim', () => {
		const result = essentialMonthly({
			...threeCycles,
			categories: ['leisure', 'transport']
		});
		expect(result.perCategory).toEqual([
			{ category: 'transport', average: 30000 },
			{ category: 'leisure', average: 0 }
		]);
	});

	test('a despesa fora da janela do ciclo não entra na média', () => {
		const result = essentialMonthly({
			...threeCycles,
			closedCycles: [{ start: '2026-10-05', end: '2026-11-04' }],
			// O de setembro fica antes da abertura; o de dezembro ainda não aconteceu.
			transactions: [
				...threeCycles.transactions,
				recordEntry({
					id: 'txn_after',
					createdAt: '2026-09-01T09:00:00.000Z',
					date: '2026-12-04',
					description: 'Fora da janela',
					type: 'expense',
					amount: 700000,
					category: 'housing',
					accountId: 'acc_checking'
				})
			]
		});
		expect(result.essentialMonthly).toBe(240000);
	});
});

describe('a validação das categorias', () => {
	test('categoria inexistente lança `unknown_category`', () => {
		const error = captureDomainError(() =>
			essentialMonthly({ ...threeCycles, categories: ['cripto'] })
		);
		expect(error.code).toBe('unknown_category');
	});

	test('categoria conhecida sem fluxo de saída lança `unknown_category`', () => {
		for (const category of ['salary', 'transfer', 'credit-card'] as TransactionCategory[]) {
			const error = captureDomainError(() =>
				essentialMonthly({ ...threeCycles, categories: [category] })
			);
			expect(error.code).toBe('unknown_category');
		}
	});
});
