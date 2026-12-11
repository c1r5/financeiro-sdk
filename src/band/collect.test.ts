import { describe, expect, test } from 'bun:test';
import { createCard, registerPurchase, payInvoice } from '../card/card';
import type { Cycle } from '../cycle/resolve';
import { markDayPaid, setDayAmount, type Forecast } from '../forecast/forecast';
import type { Account } from '../ledger/domain/account';
import { recordEntry } from '../ledger/domain/record-entry';
import type { Transaction } from '../ledger/domain/transaction';
import { createRecurring, markPaid } from '../recurring/recurring';
import { addCategory, CATEGORIES } from '../categories/catalog';
import { BAND_CATEGORIES, isBandCategory } from './basis';
import { collectCommitted, collectRealized, type BandInput } from './collect';

const CREATED = '2026-01-01T00:00:00.000Z';

const CHECKING: Account = {
	id: 'acc_a',
	type: 'checking',
	name: 'Checking',
	description: '',
	openingBalance: 0,
	active: true,
	createdAt: CREATED
};

const SAVINGS: Account = {
	id: 'acc_savings',
	type: 'savings',
	name: 'Savings',
	description: '',
	openingBalance: 0,
	active: true,
	createdAt: CREATED
};

const CYCLE: Cycle = {
	start: '2026-12-05',
	end: '2027-01-04',
	daysRemaining: 21,
	salary: '2026-12-05',
	noNextIncome: false
};

function entry(input: {
	id: string;
	date: string;
	amount: number;
	type?: Transaction['type'];
	category?: Transaction['category'];
	description?: string;
	destinationAccountId?: string;
	cardId?: string;
}): Transaction {
	const transaction = recordEntry({
		id: input.id,
		createdAt: CREATED,
		date: input.date,
		description: input.description ?? input.id,
		type: input.type ?? 'expense',
		amount: input.amount,
		category: input.category ?? 'food',
		accountId: CHECKING.id
	});
	if (input.destinationAccountId !== undefined) {
		transaction.destinationAccountId = input.destinationAccountId;
	}
	if (input.cardId !== undefined) transaction.cardId = input.cardId;
	return transaction;
}

function input(overrides: Partial<BandInput> = {}): BandInput {
	return {
		accounts: [CHECKING, SAVINGS],
		transactions: [],
		recurrings: [],
		forecasts: [],
		cards: [],
		cycle: CYCLE,
		basis: 'cash+card',
		asOf: '2026-12-15',
		...overrides
	};
}

const VISA = createCard({
	id: 'card_x',
	createdAt: CREATED,
	name: 'Visa',
	limit: 500_000,
	closingDay: 20,
	dueDay: 25,
	color: 'blue'
});

function purchase(id: string, date: string, amount: number): Transaction {
	return registerPurchase({
		id,
		createdAt: CREATED,
		card: VISA,
		date,
		description: id,
		amount,
		category: 'pharmacy'
	});
}

describe('o catálogo da faixa', () => {
	test('aceita consumo e recusa dívida, imposto, destino e cartão', () => {
		expect(isBandCategory('food')).toBe(true);
		expect(isBandCategory('groceries')).toBe(true);
		expect(isBandCategory('pharmacy')).toBe(true);
		expect(isBandCategory('other')).toBe(true);
		expect(isBandCategory('debt')).toBe(false);
		expect(isBandCategory('taxes')).toBe(false);
		expect(isBandCategory('savings')).toBe(false);
		expect(isBandCategory('investment')).toBe(false);
		expect(isBandCategory('transfer')).toBe(false);
		expect(isBandCategory('credit-card')).toBe(false);
		expect(BAND_CATEGORIES.size).toBe(11);
	});

	test('gifts no catálogo conta na faixa', () => {
		const catalog = addCategory(CATEGORIES, { value: 'gifts', flow: ['expense'] });
		expect(isBandCategory('gifts', catalog)).toBe(true);
		const gift = recordEntry(
			{
				id: 'txn_gift',
				createdAt: CREATED,
				date: '2026-12-09',
				description: 'Presente',
				type: 'expense',
				amount: 4000,
				category: 'gifts',
				accountId: CHECKING.id
			},
			catalog
		);
		const realized = collectRealized(input({ catalog, transactions: [gift] }));
		expect(realized.total).toBe(4000);
	});
});

describe('o realizado', () => {
	test('conta despesa paga dentro do ciclo e deixa a futura no comprometido', () => {
		const realized = collectRealized(
			input({
				transactions: [entry({ id: 'txn_1', date: '2026-12-09', amount: 5000 }), entry({ id: 'txn_2', date: '2026-12-22', amount: 7000 })]
			})
		);
		expect(realized.total).toBe(5000);
		expect(realized.expenses.map((item) => item.id)).toEqual(['txn_1']);
		const committed = collectCommitted(
			input({
				transactions: [entry({ id: 'txn_1', date: '2026-12-09', amount: 5000 }), entry({ id: 'txn_2', date: '2026-12-22', amount: 7000 })]
			})
		);
		expect(committed.total).toBe(7000);
	});

	test('ignora pagamento de fatura, transferência e categoria fora da faixa', () => {
		const realized = collectRealized(
			input({
				transactions: [
					entry({ id: 'txn_invoice', date: '2026-12-10', amount: 9000, type: 'invoice-payment', category: 'credit-card' }),
					entry({ id: 'txn_transfer', date: '2026-12-10', amount: 9000, type: 'transfer', category: 'transfer', destinationAccountId: SAVINGS.id }),
					entry({ id: 'txn_debt', date: '2026-12-10', amount: 9000, category: 'debt' }),
					entry({ id: 'txn_keep', date: '2026-12-10', amount: 1000 })
				]
			})
		);
		expect(realized.total).toBe(1000);
		expect(realized.expenses.map((item) => item.id)).toEqual(['txn_keep']);
	});

	test('`cash` não enxerga cartão e `cash+card` soma a compra pela competência', () => {
		const transactions = [
			purchase('txn_card_1', '2026-12-02', 5000),
			purchase('txn_card_2', '2026-11-30', 1000),
			purchase('txn_card_3', '2027-01-06', 2000)
		];
		const cash = collectRealized(input({ transactions, basis: 'cash' }));
		expect(cash.total).toBe(0);
		const withCard = collectRealized(input({ transactions, basis: 'cash+card' }));
		// 30/11 fica antes da janela de competência e 06/01 depois do ciclo.
		expect(withCard.total).toBe(5000);
	});

	test('a compra depois do corte entra no comprometido, não no realizado', () => {
		const realized = collectRealized(input({ transactions: [purchase('txn_card', '2026-12-18', 4000)] }));
		expect(realized.total).toBe(0);
		const committed = collectCommitted(input({ transactions: [purchase('txn_card', '2026-12-18', 4000)] }));
		expect(committed.total).toBe(4000);
	});

	test('fatura paga pela metade não muda o gasto pela competência', () => {
		const transactions = [
			purchase('txn_card_1', '2026-12-08', 10000),
			purchase('txn_card_2', '2026-12-12', 4000),
			payInvoice({
				id: 'txn_payment',
				createdAt: CREATED,
				card: VISA,
				accountId: CHECKING.id,
				date: '2026-12-18',
				amount: 7000,
				invoiceReference: '2026-12'
			})
		];
		const realized = collectRealized(input({ transactions }));
		expect(realized.total).toBe(14000);
		expect(realized.expenses.map((item) => item.id)).toEqual(['txn_card_1', 'txn_card_2']);
	});
});

describe('o dedupe de pagamento vinculado', () => {
	const rent = createRecurring({
		id: 'rec_rent',
		createdAt: CREATED,
		name: 'Rent',
		category: 'housing',
		type: 'expense',
		expectedAmount: 200_000,
		dueDay: 20,
		startsOn: '2020-01-01',
		accountId: CHECKING.id
	});

	test('a recorrência paga sai do gasto genérico e volta pelo valor real, uma vez', () => {
		const payment = entry({ id: 'txn_payment', date: '2026-12-10', amount: 190_000, category: 'housing' });
		const paid = markPaid(rent, '2026-12', payment.id, payment.date, payment.amount, '2026-12-15');
		const realized = collectRealized(input({ recurrings: [paid], transactions: [payment] }));
		expect(realized.total).toBe(190_000);
		expect(realized.expenses.map((item) => item.id)).toEqual(['txn_payment']);
	});

	test('a recorrência pendente fica no comprometido e não no realizado', () => {
		const realized = collectRealized(input({ recurrings: [rent] }));
		expect(realized.total).toBe(0);
		const committed = collectCommitted(input({ recurrings: [rent] }));
		expect(committed.total).toBe(200_000);
		expect(committed.commitments[0]?.source).toBe('recurring');
	});

	test('paga sem lançamento vinculado marca `missingPayment` e conta o esperado', () => {
		const orphan = markPaid(rent, '2026-12', 'txn_gone', '2026-12-20', 200_000, '2026-12-20');
		const realized = collectRealized(input({ recurrings: [orphan] }));
		expect(realized.missingPayment).toBe(true);
		expect(realized.total).toBe(200_000);
		expect(realized.expenses).toEqual([
			{
				date: '2026-12-20',
				description: 'Rent',
				amount: 200_000,
				category: 'housing',
				source: 'recurring',
				id: 'rec_rent'
			}
		]);
	});

	test('a recorrência de cartão sai da faixa: o cartão é medido pela competência', () => {
		const onCard = createRecurring({
			id: 'rec_card',
			createdAt: CREATED,
			name: 'Streaming',
			category: 'subscriptions',
			type: 'expense',
			expectedAmount: 3000,
			dueDay: 12,
			startsOn: '2020-01-01',
			accountId: CHECKING.id,
			cardId: VISA.id
		});
		const realized = collectRealized(input({ recurrings: [onCard] }));
		const committed = collectCommitted(input({ recurrings: [onCard] }));
		expect(realized.total).toBe(0);
		expect(committed.total).toBe(0);
	});
});

describe('a previsão', () => {
	const gym: Forecast = {
		id: 'fc_gym',
		name: 'Gym',
		amount: 12_000,
		type: 'expense',
		frequency: 'monthly',
		date: '2026-12-18',
		category: 'subscriptions'
	};

	test('pendente entra no comprometido', () => {
		const committed = collectCommitted(input({ forecasts: [gym] }));
		expect(committed.total).toBe(12_000);
		expect(committed.commitments[0]).toMatchObject({ source: 'forecast', id: 'fc_gym' });
	});

	test('paga com valor diferente do previsto volta pelo valor real do dia', () => {
		const lunch: Forecast = {
			id: 'fc_lunch',
			name: 'Lunch',
			amount: 3000,
			type: 'expense',
			frequency: 'daily',
			date: '2026-12-07',
			weekdays: [1],
			category: 'food'
		};
		const adjusted = setDayAmount(lunch, '2026-12-07', 6000);
		const payment = entry({ id: 'txn_lunch', date: '2026-12-07', amount: 6000, category: 'food' });
		const paid = markDayPaid(adjusted, '2026-12-07', payment.id, payment.date, payment.amount, '2026-12-15');
		const realized = collectRealized(input({ forecasts: [paid], transactions: [payment] }));
		expect(realized.total).toBe(6000);
		expect(realized.expenses.map((item) => item.id)).toEqual(['txn_lunch']);
	});

	test('paga sem vínculo usa o valor do dia e não marca dado faltando', () => {
		const lunch: Forecast = {
			id: 'fc_lunch',
			name: 'Lunch',
			amount: 3000,
			type: 'expense',
			frequency: 'daily',
			date: '2026-12-07',
			weekdays: [1],
			category: 'food'
		};
		const paid = markDayPaid(lunch, '2026-12-07', 'txn_gone', '2026-12-07', 3000, '2026-12-15');
		const realized = collectRealized(input({ forecasts: [paid] }));
		expect(realized.missingPayment).toBe(false);
		expect(realized.total).toBe(3000);
	});
});

describe('a interação dos quatro casos', () => {
	test('pendente, paga, previsão, fatura e transferência no mesmo ciclo', () => {
		const rent = createRecurring({
			id: 'rec_rent',
			createdAt: CREATED,
			name: 'Rent',
			category: 'housing',
			type: 'expense',
			expectedAmount: 200_000,
			dueDay: 20,
			startsOn: '2020-01-01',
			accountId: CHECKING.id
		});
		const internet = createRecurring({
			id: 'rec_internet',
			createdAt: CREATED,
			name: 'Internet',
			category: 'utilities',
			type: 'expense',
			expectedAmount: 15_000,
			dueDay: 10,
			startsOn: '2020-01-01',
			accountId: CHECKING.id
		});
		const internetPayment = entry({ id: 'txn_internet', date: '2026-12-10', amount: 15_000, category: 'utilities' });
		const gym: Forecast = {
			id: 'fc_gym',
			name: 'Gym',
			amount: 12_000,
			type: 'expense',
			frequency: 'monthly',
			date: '2026-12-18',
			category: 'subscriptions'
		};
		const transactions = [
			internetPayment,
			purchase('txn_card_1', '2026-12-10', 7000),
			purchase('txn_card_2', '2026-12-21', 9000),
			payInvoice({
				id: 'txn_invoice',
				createdAt: CREATED,
				card: VISA,
				accountId: CHECKING.id,
				date: '2026-12-15',
				amount: 6000,
				invoiceReference: '2026-12'
			}),
			entry({ id: 'txn_transfer', date: '2026-12-08', amount: 25_000, type: 'transfer', category: 'transfer', destinationAccountId: SAVINGS.id })
		];
		const band = input({
			transactions,
			recurrings: [rent, markPaid(internet, '2026-12', internetPayment.id, internetPayment.date, internetPayment.amount, '2026-12-15')],
			forecasts: [gym],
			cards: [VISA]
		});
		const realized = collectRealized(band);
		const committed = collectCommitted(band);
		// Realizado: internet pelo lançamento e a compra do cartão até o corte.
		expect(realized.total).toBe(15_000 + 7000);
		// Comprometido: aluguel pendente, previsão pendente e a compra depois do corte.
		expect(committed.total).toBe(200_000 + 12_000 + 9000);
		expect(committed.commitments.map((item) => item.id)).toEqual(['fc_gym', 'rec_rent', 'txn_card_2']);
		// Nenhuma fatura paga, nenhuma transferência e nenhum item duplicado.
		const ids = [...realized.expenses, ...committed.commitments].map((item) => item.id);
		expect(new Set(ids).size).toBe(ids.length);
		expect(ids).not.toContain('txn_invoice');
		expect(ids).not.toContain('txn_transfer');
	});

	test('`cash` ignora cartão e o resto continua igual', () => {
		const band = input({
			transactions: [purchase('txn_card', '2026-12-10', 7000), entry({ id: 'txn_market', date: '2026-12-09', amount: 4000, category: 'groceries' })],
			basis: 'cash'
		});
		const realized = collectRealized(band);
		expect(realized.total).toBe(4000);
		expect(realized.expenses.map((item) => item.id)).toEqual(['txn_market']);
	});
});
