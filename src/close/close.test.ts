import { expect, test } from 'bun:test';
import type { Account } from '../ledger/domain/account';
import { DomainError } from '../ledger/domain/error';
import { recordEntry } from '../ledger/domain/record-entry';
import { closeMonth, type CloseMonthInput } from './close';

const CREATED = '2026-11-01T12:00:00.000Z';

const CHECKING: Account = {
	id: 'acc_a',
	type: 'checking',
	name: 'Conta A',
	description: '',
	openingBalance: 0,
	active: true,
	createdAt: CREATED
};

function input(overrides: Partial<CloseMonthInput> = {}): CloseMonthInput {
	return {
		month: '2026-11',
		cycle: 'month',
		basis: 'cash',
		asOf: '2026-12-11',
		accounts: [CHECKING],
		transactions: [
			recordEntry({
				id: 'food',
				createdAt: CREATED,
				date: '2026-11-10',
				description: 'Almoço',
				type: 'expense',
				amount: 50000,
				category: 'food',
				accountId: CHECKING.id
			}),
			recordEntry({
				id: 'groceries',
				createdAt: CREATED,
				date: '2026-11-12',
				description: 'Mercado',
				type: 'expense',
				amount: 43000,
				category: 'groceries',
				accountId: CHECKING.id
			}),
			recordEntry({
				id: 'card',
				createdAt: CREATED,
				date: '2026-11-15',
				description: 'Farmácia no cartão',
				type: 'card-expense',
				amount: 8000,
				category: 'groceries',
				accountId: CHECKING.id,
				cardId: 'card_x'
			}),
			recordEntry({
				id: 'invoice',
				createdAt: CREATED,
				date: '2026-11-20',
				description: 'Fatura',
				type: 'invoice-payment',
				amount: 90000,
				category: 'credit-card',
				accountId: CHECKING.id
			}),
			recordEntry({
				id: 'transfer',
				createdAt: CREATED,
				date: '2026-11-22',
				description: 'Reserva',
				type: 'transfer',
				amount: 100000,
				category: 'transfer',
				accountId: CHECKING.id,
				destinationAccountId: 'acc_b'
			})
		],
		recurrings: [],
		forecasts: [],
		budgets: [
			{ category: 'groceries', ceiling: 70000 },
			{ category: 'food', ceiling: 40000 }
		],
		...overrides
	};
}

test('fecha o mês com teto estourado e teto com sobra, e a mesma entrada devolve a mesma saída', () => {
	const closed = input();
	expect(closed.month).toBe('2026-11');
	expect(closed.cycle).toBe('month');
	expect(closed.basis).toBe('cash');
	expect(closed.asOf).toBe('2026-12-11');
	expect(closed.budgets).toHaveLength(2);

	const first = closeMonth(closed);
	expect(first).toEqual({
		month: '2026-11',
		cycle: { start: '2026-11-01', end: '2026-11-30' },
		basis: 'cash',
		planned: 110000,
		actual: 93000,
		variance: 17000,
		varianceBps: 1545,
		categories: [
			{ category: 'food', planned: 40000, actual: 50000, variance: -10000 },
			{ category: 'groceries', planned: 70000, actual: 43000, variance: 27000 }
		],
		openCommitments: 0,
		warnings: []
	});
	expect(closeMonth(closed)).toEqual(first);

	const withCard = closeMonth(input({ basis: 'all' }));
	expect(withCard.actual).toBe(101000);
	expect(withCard.variance).toBe(9000);
	expect(withCard.categories).toEqual([
		{ category: 'food', planned: 40000, actual: 50000, variance: -10000 },
		{ category: 'groceries', planned: 70000, actual: 51000, variance: 19000 }
	]);

	expect(closeMonth(input({ asOf: '2026-11-30' })).warnings).toEqual(['month_open']);

	let thrown: unknown;
	try {
		closeMonth(input({ month: '2026-12', asOf: '2026-11-30' }));
	} catch (error) {
		thrown = error;
	}
	expect(thrown).toBeInstanceOf(DomainError);
	expect((thrown as DomainError).code).toBe('invalid_amount');
});
