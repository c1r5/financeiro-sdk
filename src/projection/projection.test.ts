import { expect, test } from 'bun:test';
import { createCard, registerPurchase } from '../card/card';
import type { Account } from '../ledger/domain/account';
import { recordEntry } from '../ledger/domain/record-entry';
import type { Forecast } from '../forecast/forecast';
import { createRecurring, markPaid } from '../recurring/recurring';
import {
	NEXT_INCOME_HORIZON_DAYS,
	DEFAULT_DAILY_WINDOW,
	applyHypotheticalSpend,
	crunchDate,
	averageDailyOneOffSpend,
	dailySpendAvailable,
	realFlowOnDay,
	sustainableDailyLimit,
	dailySpendLimit,
	projectBalance,
	nextRelevantIncome,
	summarizeFlow,
	availableBalanceUntil,
	type ProjectedDay
} from './projection';

test('a projeção gasta o caixa, a fatura no vencimento e a margem antes do rateio', () => {
	expect(DEFAULT_DAILY_WINDOW).toBe(60);
	expect(NEXT_INCOME_HORIZON_DAYS).toBe(62);

	const createdAt = '2026-03-01T12:00:00.000Z';
	const checking: Account = {
		id: 'cc',
		type: 'checking',
		name: 'Nubank',
		description: '',
		openingBalance: 0,
		active: true,
		createdAt
	};
	const savings: Account = {
		id: 'pp',
		type: 'savings',
		name: 'Reserva',
		description: '',
		openingBalance: 0,
		active: true,
		createdAt
	};
	const nubank = createCard({
		id: 'nubank',
		createdAt,
		name: 'Nubank',
		limit: 500000,
		closingDay: 20,
		dueDay: 25,
		color: '#3B82F6'
	});
	const visa = createCard({
		id: 'visa',
		createdAt,
		name: 'Visa',
		limit: 200000,
		closingDay: 5,
		dueDay: 3,
		color: '#111111'
	});
	const internet = createRecurring({
		id: 'internet',
		createdAt,
		name: 'Internet',
		category: 'utilities',
		type: 'expense',
		expectedAmount: 10000,
		dueDay: 5,
		startsOn: '2026-01-01',
		accountId: 'cc'
	});
	const rent = createRecurring({
		id: 'aluguel',
		createdAt,
		name: 'Aluguel',
		category: 'housing',
		type: 'expense',
		expectedAmount: 30000,
		dueDay: 15,
		startsOn: '2026-01-01',
		accountId: 'cc'
	});
	const onCard = createRecurring({
		id: 'assinatura',
		createdAt,
		name: 'Assinatura',
		category: 'subscriptions',
		type: 'expense',
		expectedAmount: 90000,
		dueDay: 10,
		startsOn: '2026-01-01',
		accountId: 'cc',
		cardId: 'nubank'
	});
	const onSavings = createRecurring({
		id: 'goal',
		createdAt,
		name: 'Objetivo',
		category: 'savings',
		type: 'expense',
		expectedAmount: 90000,
		dueDay: 10,
		startsOn: '2026-01-01',
		accountId: 'pp'
	});
	const yesterday = recordEntry({
		id: 'ontem',
		createdAt,
		date: '2026-03-09',
		description: 'Mercado',
		type: 'expense',
		amount: 5000,
		category: 'groceries',
		accountId: 'cc'
	});
	const freelance = recordEntry({
		id: 'freela',
		createdAt,
		date: '2026-03-12',
		description: 'Freelance',
		type: 'income',
		amount: 20000,
		category: 'freelance',
		accountId: 'cc'
	});
	const reserve = recordEntry({
		id: 'reserve',
		createdAt,
		date: '2026-03-12',
		description: 'Guardar',
		type: 'expense',
		amount: 50000,
		category: 'savings',
		accountId: 'pp'
	});
	const nubankPurchase = registerPurchase({
		id: 'compra-nubank',
		createdAt,
		card: nubank,
		date: '2026-03-05',
		description: 'Mercado no cartão',
		amount: 40000,
		category: 'groceries'
	});
	const visaPurchase = registerPurchase({
		id: 'compra-visa',
		createdAt,
		card: visa,
		date: '2026-02-01',
		description: 'Compra antiga',
		amount: 8000,
		category: 'leisure'
	});
	const repair: Forecast = {
		id: 'conserto',
		name: 'Conserto',
		amount: 7000,
		type: 'expense',
		frequency: 'once',
		date: '2026-03-01'
	};
	const lunch: Forecast = {
		id: 'almoco',
		name: 'Almoço',
		amount: 1500,
		type: 'expense',
		frequency: 'daily',
		weekdays: [2],
		date: '2026-03-01'
	};
	const coffee: Forecast = {
		...lunch,
		id: 'cafe',
		name: 'Café',
		amount: 9999,
		statusByDay: {
			'2026-03-10': 'paid',
			'2026-03-17': 'paid',
			'2026-03-24': 'paid'
		}
	};

	const days = projectBalance({
		currentBalance: 100000,
		transactions: [yesterday, freelance, reserve, nubankPurchase, visaPurchase],
		accounts: [checking, savings],
		startsOn: '2026-03-10',
		horizonDays: 20,
		recurrings: [internet, rent, onCard, onSavings],
		cards: [nubank, visa],
		forecasts: [repair, lunch, coffee],
		retroactiveDays: 1
	});
	const byDate = (date: string) => days.find((d) => d.date === date);
	const names = (date: string) => byDate(date)?.events.map((e) => e.name) ?? [];

	expect(byDate('2026-03-09')?.projectedBalance).toBe(100000);
	expect(names('2026-03-09')).toEqual(['Mercado']);
	expect(byDate('2026-03-10')?.projectedBalance).toBe(73500);
	expect(names('2026-03-10')).toEqual(['Internet', 'Conserto', 'Almoço', 'Fatura Visa']);
	expect(names('2026-03-12')).toEqual(['Freelance']);
	expect(byDate('2026-03-12')?.projectedBalance).toBe(93500);
	expect(byDate('2026-03-15')?.projectedBalance).toBe(63500);
	expect(byDate('2026-03-17')?.projectedBalance).toBe(62000);
	expect(byDate('2026-03-24')?.projectedBalance).toBe(60500);
	expect(names('2026-03-25')).toEqual(['Fatura Nubank']);
	expect(byDate('2026-03-25')?.projectedBalance).toBe(20500);
	expect(days.flatMap((d) => d.events.map((e) => e.name))).not.toContain('Guardar');
	expect(days.flatMap((d) => d.events.map((e) => e.name))).not.toContain('Café');
	expect(days.flatMap((d) => d.events.map((e) => e.name))).not.toContain('Mercado no cartão');

	const series: ProjectedDay[] = [
		{ date: '2026-03-01', projectedBalance: 10000, events: [] },
		{
			date: '2026-03-02',
			projectedBalance: 10000,
			events: [{ name: 'Salário', amount: 1000, type: 'income' }]
		},
		{ date: '2026-03-03', projectedBalance: 7000, events: [] }
	];
	expect(dailySpendAvailable(series, 1000)).toEqual([2000, 3000, 6000]);
	expect(sustainableDailyLimit(series, 2, 1000)).toBe(4500);
	expect(sustainableDailyLimit(series, 0, 1000)).toBe(9000);
	expect(
		crunchDate({
			days: series,
			nextIncomeIndex: 2,
			currentPace: 5000,
			dailyLimit: 2000,
			safetyMargin: 1000
		})
	).toEqual({ date: '2026-03-02', comfortableDays: 1, dailyReductionNeeded: 3000 });
	expect(applyHypotheticalSpend(series, 100, 1)[0].projectedBalance).toBe(10000);
	expect(applyHypotheticalSpend(series, 100, 1)[1].projectedBalance).toBe(9900);
	expect(summarizeFlow(series)).toEqual({ income: 1000, expense: 0 });
	expect(dailySpendLimit(300, 100, 30)).toBe(7);
	expect(nextRelevantIncome(series)).toEqual({
		date: '2026-03-02',
		name: 'Salário',
		amount: 1000
	});
	expect(availableBalanceUntil(series, '2026-03-02')).toBe(9000);
	expect(
		realFlowOnDay({
			transactions: [yesterday, reserve, nubankPurchase],
			accounts: [checking, savings],
			date: '2026-03-09'
		})
	).toEqual({ income: 0, expense: 5000 });

	const paidOne = markPaid(
		createRecurring({
			id: 'padaria',
			createdAt,
			name: 'Padaria',
			category: 'food',
			type: 'expense',
			expectedAmount: 2000,
			dueDay: 5,
			startsOn: '2026-01-01',
			accountId: 'cc'
		}),
		'2026-03',
		{ transactionId: 'ontem', paidOn: '2026-03-09', amount: 2000, today: '2026-03-10' }
	);
	expect(
		averageDailyOneOffSpend({
			transactions: [yesterday, reserve],
			accounts: [checking, savings],
			recurrings: [paidOne],
			endsOn: '2026-03-10',
			windowDays: 10
		})
	).toBe(300);
});
