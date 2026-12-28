import { expect, test } from 'bun:test';
import type { Account } from '../ledger/domain/account';
import { DomainError } from '../ledger/domain/error';
import { recordEntry } from '../ledger/domain/record-entry';
import type { Recurring } from '../recurring/recurring';
import { createCard } from '../card/card';
import { closeMonth, type CloseMonthInput } from './close';

const CREATED = '2026-12-01T12:00:00.000Z';

const CHECKING: Account = {
	id: 'acc_a',
	type: 'checking',
	name: 'Conta A',
	description: '',
	openingBalance: 300000,
	active: true,
	createdAt: CREATED
};

const CARD = createCard({
	id: 'card_1',
	createdAt: CREATED,
	name: 'Cartão',
	limit: 500000,
	closingDay: 20,
	dueDay: 25,
	color: '#3B82F6'
});

function rfcInput(overrides: Partial<CloseMonthInput> = {}): CloseMonthInput {
	return {
		month: '2026-12',
		cycle: 'month',
		basis: 'cash',
		asOf: '2027-01-02',
		accounts: [CHECKING],
		transactions: [
			recordEntry({
				id: 'txn_groceries',
				createdAt: CREATED,
				date: '2026-12-05',
				description: 'Mercado',
				type: 'expense',
				amount: 42000,
				category: 'groceries',
				accountId: CHECKING.id
			}),
			recordEntry({
				id: 'txn_food',
				createdAt: CREATED,
				date: '2026-12-06',
				description: 'Almoço',
				type: 'expense',
				amount: 33000,
				category: 'food',
				accountId: CHECKING.id
			}),
			recordEntry({
				id: 'txn_transport',
				createdAt: CREATED,
				date: '2026-12-07',
				description: 'Ônibus',
				type: 'expense',
				amount: 18000,
				category: 'transport',
				accountId: CHECKING.id
			}),
			recordEntry({
				id: 'card_leisure',
				createdAt: CREATED,
				date: '2026-12-10',
				description: 'Cinema',
				type: 'card-expense',
				amount: 25000,
				category: 'leisure',
				accountId: CARD.id,
				cardId: CARD.id
			}),
			recordEntry({
				id: 'invoice',
				createdAt: CREATED,
				date: '2026-12-20',
				description: 'Fatura',
				type: 'invoice-payment',
				amount: 90000,
				category: 'credit-card',
				accountId: CHECKING.id
			}),
			recordEntry({
				id: 'transfer',
				createdAt: CREATED,
				date: '2026-12-22',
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
			{ category: 'groceries', ceiling: 60000 },
			{ category: 'food', ceiling: 30000 },
			{ category: 'transport', ceiling: 20000 }
		],
		...overrides
	};
}

function recurring(overrides: Partial<Recurring> = {}): Recurring {
	return {
		id: 'rec_1',
		name: 'Mercado',
		category: 'groceries',
		type: 'expense',
		expectedAmount: 55000,
		dueDay: 5,
		startsOn: '2026-01-05',
		accountId: CHECKING.id,
		active: true,
		statusByMonth: {},
		createdAt: CREATED,
		...overrides
	};
}

test('fecha dezembro com o planejado por teto e devolve subtotais e status', () => {
	const closed = closeMonth(rfcInput());
	expect(closed).toEqual({
		month: '2026-12',
		cycle: { start: '2026-12-01', end: '2026-12-31' },
		basis: 'cash',
		status: 'closed',
		planned: 110000,
		actual: 93000,
		variance: 17000,
		varianceBps: 1545,
		categories: [
			{
				category: 'food',
				planned: 30000,
				actual: 33000,
				variance: -3000,
				varianceBps: -1000,
				status: 'over',
				plannedSource: 'budget'
			},
			{
				category: 'groceries',
				planned: 60000,
				actual: 42000,
				variance: 18000,
				varianceBps: 3000,
				status: 'under',
				plannedSource: 'budget'
			},
			{
				category: 'transport',
				planned: 20000,
				actual: 18000,
				variance: 2000,
				varianceBps: 1000,
				status: 'under',
				plannedSource: 'budget'
			}
		],
		subtotals: {
			cash: { planned: 110000, actual: 93000 },
			card: { planned: 0, actual: 25000 },
			total: { planned: 110000, actual: 118000 }
		},
		note: null,
		openCommitments: 0,
		warnings: []
	});
	expect('transactions' in closed).toBe(false);
	expect('commitments' in closed).toBe(false);
	expect(closeMonth(rfcInput())).toEqual(closed);
});

test('base all inclui o cartão no topo e a base cash o mantém só no subtotal', () => {
	const cash = closeMonth(rfcInput({ basis: 'cash' }));
	expect(cash.categories.map((row) => row.category)).toEqual(['food', 'groceries', 'transport']);
	expect(cash.subtotals.card).toEqual({ planned: 0, actual: 25000 });

	const all = closeMonth(rfcInput({ basis: 'all' }));
	expect(all.categories.find((row) => row.category === 'leisure')).toEqual({
		category: 'leisure',
		planned: 0,
		actual: 25000,
		variance: -25000,
		varianceBps: null,
		status: 'over',
		plannedSource: 'none'
	});
	expect(all.planned).toBe(110000);
	expect(all.actual).toBe(118000);
	expect(all.variance).toBe(-8000);
	expect(all.varianceBps).toBe(-727);
	expect(all.subtotals.total).toEqual({ planned: 110000, actual: 118000 });

	const card = closeMonth(rfcInput({ basis: 'card' }));
	expect(card.planned).toBe(0);
	expect(card.actual).toBe(25000);
	expect(card.categories.map((row) => row.category)).toEqual(['leisure']);
});

test('planejado sem teto vem de recorrência e previsão, com open_commitments e itens', () => {
	const rec = recurring();
	const forecastInput = rfcInput({
		budgets: [],
		recurrings: [rec],
		forecasts: [
			{
				id: 'fc_1',
				name: 'Luz',
				amount: 10000,
				type: 'expense',
				frequency: 'monthly',
				date: '2026-12-10',
				category: 'food'
			}
		],
		transactions: [rfcInput().transactions[0]!],
		note: 'fim do ano',
		items: true
	});
	const closed = closeMonth(forecastInput);
	const groceries = closed.categories.find((row) => row.category === 'groceries');
	expect(groceries).toEqual({
		category: 'groceries',
		planned: 55000,
		actual: 42000,
		variance: 13000,
		varianceBps: 2364,
		status: 'under',
		plannedSource: 'recurring'
	});
	expect(closed.categories.find((row) => row.category === 'food')).toEqual({
		category: 'food',
		planned: 10000,
		actual: 0,
		variance: 10000,
		varianceBps: 10000,
		status: 'under',
		plannedSource: 'forecast'
	});
	expect(closed.planned).toBe(65000);
	expect(closed.actual).toBe(42000);
	expect(closed.note).toBe('fim do ano');
	expect(closed.openCommitments).toBe(65000);
	expect(closed.warnings).toEqual(['open_commitments']);
	expect(closed.transactions).toEqual([
		{
			id: 'txn_groceries',
			date: '2026-12-05',
			amount: 42000,
			description: 'Mercado',
			source: 'transaction',
			category: 'groceries'
		}
	]);
	expect(closed.commitments).toEqual([
		{
			id: 'rec_1',
			date: '2026-12-05',
			amount: 55000,
			name: 'Mercado',
			source: 'recurring',
			category: 'groceries'
		},
		{
			id: 'fc_1',
			date: '2026-12-10',
			amount: 10000,
			name: 'Luz',
			source: 'forecast',
			category: 'food'
		}
	]);
});

test('recorrência e previsão na mesma categoria dão plannedSource mixed', () => {
	const closed = closeMonth(
		rfcInput({
			budgets: [],
			recurrings: [recurring()],
			forecasts: [
				{
					id: 'fc_1',
					name: 'Feira',
					amount: 5000,
					type: 'expense',
					frequency: 'monthly',
					date: '2026-12-10',
					category: 'groceries'
				}
			],
			transactions: []
		})
	);
	const row = closed.categories.find((category) => category.category === 'groceries');
	expect(row?.planned).toBe(60000);
	expect(row?.plannedSource).toBe('mixed');
});

test('mês corrente fecha provisório com month_open e mês futuro falha', () => {
	const current = closeMonth(rfcInput({ asOf: '2026-12-15' }));
	expect(current.status).toBe('provisional');
	expect(current.warnings).toEqual(['month_open']);

	let thrown: unknown;
	try {
		closeMonth(rfcInput({ month: '2027-01', asOf: '2026-12-15' }));
	} catch (error) {
		thrown = error;
	}
	expect(thrown).toBeInstanceOf(DomainError);
	expect((thrown as DomainError).code).toBe('invalid_amount');
});

test('salário usa o ciclo que abre no mês', () => {
	const salary = recurring({
		id: 'rec_salary',
		name: 'Salário',
		category: 'salary',
		type: 'income',
		expectedAmount: 500000,
		dueDay: 5,
		startsOn: '2026-01-05'
	});
	const closed = closeMonth(
		rfcInput({
			cycle: 'salary',
			asOf: '2027-01-10',
			accounts: [CHECKING],
			transactions: [],
			recurrings: [salary],
			budgets: []
		})
	);
	expect(closed.cycle).toEqual({ start: '2026-12-05', end: '2027-01-04' });
});
