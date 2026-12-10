import { expect, test } from 'bun:test';
import { createCard, registerPurchase } from '../card/card';
import type { Account } from '../ledger/domain/account';
import { recordEntry } from '../ledger/domain/record-entry';
import type { AccountBalance } from '../ledger/domain/balances';
import type { Forecast } from '../forecast/forecast';
import { createRecurring, markPaid } from '../recurring/recurring';
import {
	calculateSplit,
	projectedIncome,
	accumulatedReserve,
	debtUsage,
	projectDebtCost
} from './split';

test('a linha fora da vigência não ganha data fabricada na dívida a pagar', () => {
	const createdAt = '2026-03-01T12:00:00.000Z';
	const expired = createRecurring({
		id: 'rec_1',
		createdAt,
		name: 'Empréstimo antigo',
		category: 'debt',
		type: 'expense',
		expectedAmount: 5000,
		dueDay: 15,
		startsOn: '2026-01-01',
		endsOn: '2026-03-10',
		accountId: 'acc_a'
	});
	const notStarted = createRecurring({
		id: 'rec_2',
		createdAt,
		name: 'Empréstimo futuro',
		category: 'debt',
		type: 'expense',
		expectedAmount: 7000,
		dueDay: 15,
		startsOn: '2026-03-20',
		accountId: 'acc_a'
	});
	const usage = debtUsage({
		recurrings: [expired, notStarted],
		transactions: [],
		forecasts: [],
		cards: [],
		month: 3,
		year: 2026,
		today: '2026-03-01'
	});
	expect(usage.toPay).toEqual([]);
	expect(usage.totalToPay).toBe(0);
});

test('a divisão guarda o resíduo em geral e a dívida usa o valor pago', () => {
	const createdAt = '2026-03-01T12:00:00.000Z';
	const split = { general: 70, debts: 20, reserve: 10 };
	const salary = createRecurring({
		id: 'salary',
		createdAt,
		name: 'Salário',
		category: 'salary',
		type: 'income',
		expectedAmount: 10001,
		dueDay: 5,
		startsOn: '2026-01-01',
		accountId: 'cc'
	});
	const daily: Forecast = {
		id: 'daily',
		name: 'Extra diário',
		amount: 99999,
		type: 'income',
		frequency: 'daily',
		weekdays: [1, 2, 3, 4, 5],
		date: '2026-03-01'
	};
	expect(
		calculateSplit({
			recurrings: [salary],
			forecasts: [daily],
			month: 3,
			year: 2026,
			split
		})
	).toEqual({ totalIncome: 10001, general: 7001, debts: 2000, reserve: 1000 });

	const nubank = createCard({
		id: 'nubank',
		createdAt,
		name: 'Nubank',
		limit: 500000,
		closingDay: 10,
		dueDay: 20,
		color: '#3B82F6'
	});
	const annuityCard = createCard({
		id: 'anuidade-cartao',
		createdAt,
		name: 'Anuidade',
		limit: 100000,
		closingDay: 10,
		dueDay: 20,
		color: '#111111'
	});
	const invoice = registerPurchase({
		id: 'invoice',
		createdAt,
		card: nubank,
		date: '2026-03-05',
		description: 'Compra',
		amount: 5000,
		category: 'leisure'
	});
	const annuityExpense = registerPurchase({
		id: 'gasto-anuidade',
		createdAt,
		card: annuityCard,
		date: '2026-03-05',
		description: 'Anuidade',
		amount: 2000,
		category: 'debt'
	});
	const loan = createRecurring({
		id: 'emprestimo',
		createdAt,
		name: 'Empréstimo',
		category: 'debt',
		type: 'expense',
		expectedAmount: 4000,
		dueDay: 2,
		startsOn: '2026-01-01',
		accountId: 'cc'
	});
	const groceries = createRecurring({
		id: 'groceries',
		createdAt,
		name: 'Mercado',
		category: 'food',
		type: 'expense',
		expectedAmount: 9000,
		dueDay: 2,
		startsOn: '2026-01-01',
		accountId: 'cc'
	});
	const payment = recordEntry({
		id: 'pagamento',
		createdAt,
		date: '2026-03-08',
		description: 'Consignado',
		type: 'expense',
		amount: 1500,
		category: 'debt',
		accountId: 'cc'
	});
	const payrollLoan = markPaid(
		createRecurring({
			id: 'consignado',
			createdAt,
			name: 'Consignado',
			category: 'debt',
			type: 'expense',
			expectedAmount: 9999,
			dueDay: 8,
			startsOn: '2026-01-01',
			accountId: 'cc'
		}),
		'2026-03',
		{ transactionId: 'pagamento', paidOn: '2026-03-08', amount: 1500, today: '2026-03-08' }
	);
	const annuity = markPaid(
		createRecurring({
			id: 'anuidade',
			createdAt,
			name: 'Anuidade',
			category: 'debt',
			type: 'expense',
			expectedAmount: 2000,
			dueDay: 5,
			startsOn: '2026-01-01',
			accountId: 'cc',
			cardId: 'anuidade-cartao'
		}),
		'2026-03',
		{ transactionId: 'gasto-anuidade', paidOn: '2026-03-05', amount: 2000, today: '2026-03-05' }
	);
	const fine = recordEntry({
		id: 'multa',
		createdAt,
		date: '2026-03-04',
		description: 'Multa',
		type: 'expense',
		amount: 800,
		category: 'taxes',
		accountId: 'cc'
	});
	const iptu: Forecast = {
		id: 'iptu',
		name: 'IPTU',
		amount: 3000,
		type: 'expense',
		frequency: 'once',
		date: '2026-03-10',
		category: 'taxes'
	};
	const lunchDebt: Forecast = {
		id: 'almoco',
		name: 'Almoço',
		amount: 99999,
		type: 'expense',
		frequency: 'daily',
		weekdays: [1],
		date: '2026-03-01',
		category: 'debt'
	};

	const usage = debtUsage({
		recurrings: [loan, groceries, payrollLoan, annuity],
		transactions: [invoice, annuityExpense, payment, fine],
		forecasts: [iptu, lunchDebt],
		cards: [nubank, annuityCard],
		month: 3,
		year: 2026,
		today: '2026-03-01'
	});
	expect(usage.toPay.map((l) => l.description)).toEqual(['Empréstimo', 'IPTU', 'Fatura Nubank']);
	expect(usage.toPay.map((l) => l.date)).toEqual(['2026-03-02', '2026-03-10', '2026-03-20']);
	expect(usage.totalToPay).toBe(12000);
	expect(usage.paid.map((l) => [l.description, l.amount, l.date])).toEqual([
		['Multa', 800, '2026-03-04'],
		['Anuidade', 2000, '2026-03-05'],
		['Consignado', 1500, '2026-03-08']
	]);
	expect(usage.totalPaid).toBe(4300);
	expect(usage.toPay.some((l) => l.description === 'Fatura Anuidade')).toBe(false);
	expect(usage.paid.some((l) => l.id === 'txn:pagamento')).toBe(false);

	const incomeBase = createRecurring({
		id: 'renda',
		createdAt,
		name: 'Renda',
		category: 'salary',
		type: 'income',
		expectedAmount: 10000,
		dueDay: 5,
		startsOn: '2026-01-01',
		accountId: 'cc'
	});
	const installment = createRecurring({
		id: 'parcela',
		createdAt,
		name: 'Parcela',
		category: 'debt',
		type: 'expense',
		expectedAmount: 5000,
		dueDay: 10,
		startsOn: '2026-01-01',
		accountId: 'cc'
	});
	const cashPurchase: Forecast = {
		id: 'avista',
		name: 'À vista',
		amount: 500,
		type: 'expense',
		frequency: 'once',
		date: '2026-03-12',
		category: 'debt'
	};
	expect(
		projectDebtCost({
			recurrings: [incomeBase, installment],
			forecasts: [cashPurchase, lunchDebt],
			split,
			month: 3,
			year: 2026,
			horizons: [1, 3]
		})
	).toEqual([
		{ months: 1, debtCost: 5500, bucketAccumulated: 2000, excess: 3500 },
		{ months: 3, debtCost: 15500, bucketAccumulated: 6000, excess: 9500 }
	]);

	const reserve: Account = {
		id: 'reserve',
		type: 'savings',
		name: 'Reserva',
		description: '',
		openingBalance: 0,
		active: true,
		category: 'reserve',
		createdAt
	};
	const goal: Account = { ...reserve, id: 'goal', category: 'goal' };
	const checking: Account = { ...reserve, id: 'cc', type: 'checking', category: undefined };
	const balances: AccountBalance[] = [
		{ account: reserve, balance: 7000 },
		{ account: goal, balance: 3000 },
		{ account: checking, balance: 10000 }
	];
	expect(accumulatedReserve([reserve, goal, checking], balances)).toBe(7000);

	const freelanceEntry = recordEntry({
		id: 'income',
		createdAt,
		date: '2026-03-05',
		description: 'Pix',
		type: 'income',
		amount: 2500,
		category: 'freelance',
		accountId: 'cc'
	});
	expect(projectedIncome([freelanceEntry, fine], 3, 2026)).toBe(2500);
});