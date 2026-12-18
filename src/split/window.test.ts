import { expect, test } from 'bun:test';
import type { Card } from '../card/card';
import type { Recurring } from '../recurring/recurring';
import type { Account } from '../ledger/domain/account';
import type { Transaction } from '../ledger/domain/transaction';
import { debtsInCycle, reserveInCycle } from './window';

const CARD: Card = {
	id: 'card',
	name: 'Visa',
	limit: 500000,
	closingDay: 20,
	dueDay: 28,
	color: 'blue',
	active: true,
	createdAt: '2020-01-01T00:00:00.000Z'
};

function reserveAccount(overrides: Partial<Account> = {}): Account {
	return {
		id: 'safe',
		type: 'savings',
		name: 'Safe',
		description: '',
		openingBalance: 0,
		active: true,
		category: 'reserve',
		createdAt: '2020-01-01T00:00:00.000Z',
		...overrides
	};
}

function salary(overrides: Partial<Recurring> = {}): Recurring {
	return {
		id: 'salary',
		name: 'Salary',
		category: 'salary',
		type: 'income',
		expectedAmount: 1000000,
		dueDay: 4,
		startsOn: '2020-01-01',
		accountId: 'cash',
		active: true,
		statusByMonth: {},
		paymentsByMonth: {},
		createdAt: '2020-01-01T00:00:00.000Z',
		...overrides
	};
}

function salaryPayment(): Transaction {
	return {
		id: 'salary-payment',
		date: '2026-12-04',
		description: 'Salary',
		type: 'income',
		amount: 1000000,
		category: 'salary',
		accountId: 'cash',
		createdAt: '2026-12-04T00:00:00.000Z'
	};
}

function debtRecurring(overrides: Partial<Recurring> = {}): Recurring {
	return {
		id: 'loan',
		name: 'Loan',
		category: 'debt',
		type: 'expense',
		expectedAmount: 200000,
		dueDay: 15,
		startsOn: '2020-01-01',
		accountId: 'cash',
		active: true,
		statusByMonth: {},
		paymentsByMonth: {},
		createdAt: '2020-01-01T00:00:00.000Z',
		...overrides
	};
}

test('a fatura aberta e o pagamento somam o gasto uma vez só', () => {
	const base: Transaction[] = [
		salaryPayment(),
		{
			id: 'purchase',
			date: '2026-12-02',
			description: 'Card purchase',
			type: 'card-expense',
			amount: 300000,
			category: 'groceries',
			accountId: 'card',
			cardId: 'card',
			invoiceReference: '2026-12',
			createdAt: '2026-12-02T00:00:00.000Z'
		}
	];
	const before = debtsInCycle({
		recurrings: [salary()],
		forecasts: [],
		cards: [CARD],
		transactions: base,
		income: 1000000,
		percent: 20,
		window: { start: '2026-12-04', end: '2027-01-03' },
		today: '2026-12-05'
	});
	expect(before.total).toBe(300000);
	expect(before.lines).toHaveLength(1);
	expect(before.lines[0]).toMatchObject({ kind: 'payable', amount: 300000 });

	const paid = debtsInCycle({
		recurrings: [salary()],
		forecasts: [],
		cards: [CARD],
		transactions: [
			...base,
			{
				id: 'invoice-payment',
				date: '2026-12-06',
				description: 'Invoice payment',
				type: 'invoice-payment',
				amount: 120000,
				category: 'credit-card',
				accountId: 'cash',
				cardId: 'card',
				invoiceReference: '2026-12',
				createdAt: '2026-12-06T00:00:00.000Z'
			}
		],
		income: 1000000,
		percent: 20,
		window: { start: '2026-12-04', end: '2027-01-03' },
		today: '2026-12-06'
	});
	expect(paid.total).toBe(300000);
	expect(paid.lines).toHaveLength(2);
	expect(paid.lines.find((line) => line.kind === 'payable')?.amount).toBe(180000);
	expect(paid.lines.find((line) => line.kind === 'paid')).toMatchObject({
		id: 'invoice-payment',
		date: '2026-12-06',
		amount: 120000
	});
});

test('um pagamento de fatura conta no ciclo da data dele, uma vez, mesmo de outro mês', () => {
	const payment: Transaction = {
		id: 'invoice-payment',
		date: '2026-12-05',
		description: 'Invoice payment',
		type: 'invoice-payment',
		amount: 50000,
		category: 'credit-card',
		accountId: 'cash',
		cardId: 'card',
		invoiceReference: '2026-11',
		createdAt: '2026-12-05T00:00:00.000Z'
	};
	const cycle = { start: '2026-12-04', end: '2027-01-03' };
	const first = debtsInCycle({
		recurrings: [],
		forecasts: [],
		cards: [CARD],
		transactions: [payment],
		income: 1000000,
		percent: 20,
		window: cycle,
		today: '2026-12-05'
	});
	const again = debtsInCycle({
		recurrings: [],
		forecasts: [],
		cards: [CARD],
		transactions: [payment],
		income: 1000000,
		percent: 20,
		window: cycle,
		today: '2026-12-05'
	});

	expect(first.total).toBe(50000);
	expect(first.lines).toEqual([
		{
			id: 'invoice-payment',
			kind: 'paid',
			date: '2026-12-05',
			amount: 50000,
			description: 'Invoice payment'
		}
	]);
	expect(again).toEqual(first);

	const outside = debtsInCycle({
		recurrings: [],
		forecasts: [],
		cards: [CARD],
		transactions: [{ ...payment, id: 'old', date: '2026-11-30' }],
		income: 1000000,
		percent: 20,
		window: cycle,
		today: '2026-12-05'
	});
	expect(outside.total).toBe(0);
	expect(outside.lines).toEqual([]);
});

test('uma dívida recorrente paga conta uma vez com o pagamento real', () => {
	const recurring = debtRecurring({
		statusByMonth: { '2026-12': 'paid' },
		paymentsByMonth: { '2026-12': 'payment' }
	});
	const debts = debtsInCycle({
		recurrings: [recurring],
		forecasts: [],
		cards: [],
		transactions: [
			{
				id: 'payment',
				date: '2026-12-10',
				description: 'Loan',
				type: 'expense',
				amount: 250000,
				category: 'debt',
				accountId: 'cash',
				createdAt: '2026-12-10T00:00:00.000Z'
			}
		],
		income: 1000000,
		percent: 20,
		window: { start: '2026-12-04', end: '2027-01-03' },
		today: '2026-12-10'
	});

	expect(debts.total).toBe(250000);
	expect(debts.lines.map((line) => line.id)).toEqual(['rec:loan']);
});

test('uma recorrente paga no mês seguinte do ciclo fica com uma linha só na data do pagamento', () => {
	const recurring = debtRecurring({
		dueDay: 28,
		statusByMonth: { '2026-12': 'paid' },
		paymentsByMonth: { '2026-12': 'payment' }
	});
	const debts = debtsInCycle({
		recurrings: [recurring],
		forecasts: [],
		cards: [],
		transactions: [
			{
				id: 'payment',
				date: '2027-01-02',
				description: 'Loan',
				type: 'expense',
				amount: 180000,
				category: 'debt',
				accountId: 'cash',
				createdAt: '2027-01-02T00:00:00.000Z'
			}
		],
		income: 1000000,
		percent: 20,
		window: { start: '2026-12-04', end: '2027-01-03' },
		today: '2027-01-02'
	});

	expect(debts.total).toBe(180000);
	expect(debts.lines).toHaveLength(1);
	expect(debts.lines[0]?.date).toBe('2027-01-02');
});

test('a reserva conta transferências que entram e ignora saques e rendimento', () => {
	const reserve = reserveInCycle({
		accounts: [reserveAccount(), { ...reserveAccount(), id: 'wallet', name: 'Wallet' }],
		transactions: [
			{
				id: 'in',
				date: '2026-12-04',
				description: 'Transfer to the reserve',
				type: 'transfer',
				amount: 60000,
				category: 'other',
				accountId: 'cash',
				destinationAccountId: 'safe',
				createdAt: '2026-12-04T00:00:00.000Z'
			},
			{
				id: 'in-wallet',
				date: '2026-12-04',
				description: 'Transfer to the wallet',
				type: 'transfer',
				amount: 53000,
				category: 'other',
				accountId: 'cash',
				destinationAccountId: 'wallet',
				createdAt: '2026-12-04T00:00:00.000Z'
			},
			{
				id: 'out',
				date: '2026-12-05',
				description: 'Withdrawal',
				type: 'transfer',
				amount: 20000,
				category: 'other',
				accountId: 'safe',
				destinationAccountId: 'cash',
				createdAt: '2026-12-05T00:00:00.000Z'
			},
			{
				id: 'income',
				date: '2026-12-05',
				description: 'Yield',
				type: 'income',
				amount: 9000,
				category: 'other',
				accountId: 'safe',
				createdAt: '2026-12-05T00:00:00.000Z'
			},
			{
				id: 'before',
				date: '2026-11-20',
				description: 'Transfer before the cycle',
				type: 'transfer',
				amount: 40000,
				category: 'other',
				accountId: 'cash',
				destinationAccountId: 'safe',
				createdAt: '2026-11-20T00:00:00.000Z'
			}
		],
		income: 1000000,
		percent: 10,
		window: { start: '2026-12-04', end: '2027-01-03' }
	});

	expect(reserve).toEqual({ contributed: 113000, ceiling: 100000, excess: 13000 });
});

test('uma dívida fora da janela fica fora do total do ciclo', () => {
	const debts = debtsInCycle({
		recurrings: [debtRecurring({ dueDay: 2 })],
		forecasts: [],
		cards: [],
		transactions: [],
		income: 1000000,
		percent: 20,
		window: { start: '2026-12-04', end: '2026-12-31' },
		today: '2026-12-05'
	});

	expect(debts.total).toBe(0);
	expect(debts.lines).toEqual([]);
});

test('um ciclo que cruza meses soma os dois sem repetir linha', () => {
	const debts = debtsInCycle({
		recurrings: [debtRecurring({ dueDay: 15 })],
		forecasts: [],
		cards: [],
		transactions: [],
		income: 1000000,
		percent: 20,
		window: { start: '2026-12-04', end: '2027-01-03' },
		today: '2026-12-05'
	});

	expect(debts.total).toBe(200000);
	expect(debts.lines.map((line) => line.date)).toEqual(['2026-12-15']);
});

test('renda zero zera o teto e o excesso dos dois baldes', () => {
	const debts = debtsInCycle({
		recurrings: [debtRecurring()],
		forecasts: [],
		cards: [],
		transactions: [],
		income: 0,
		percent: 20,
		window: { start: '2026-12-04', end: '2027-01-03' },
		today: '2026-12-05'
	});
	expect(debts.ceiling).toBe(0);
	expect(debts.excess).toBe(0);

	const reserve = reserveInCycle({
		accounts: [reserveAccount()],
		transactions: [
			{
				id: 'in',
				date: '2026-12-04',
				description: 'Transfer to the reserve',
				type: 'transfer',
				amount: 50000,
				category: 'other',
				accountId: 'cash',
				destinationAccountId: 'safe',
				createdAt: '2026-12-04T00:00:00.000Z'
			}
		],
		income: 0,
		percent: 10,
		window: { start: '2026-12-04', end: '2027-01-03' }
	});
	expect(reserve.ceiling).toBe(0);
	expect(reserve.excess).toBe(0);
});
