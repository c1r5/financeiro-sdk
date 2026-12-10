import { expect, test } from 'bun:test';
import {
	createCard,
	generateSummary,
	payInvoice,
	registerInstallmentPurchase,
	registerPurchase,
	type Card
} from './card';
import { cardUsage } from './usage';

const createdAt = '2026-03-01T12:00:00.000Z';

function cardWith(limit: number): Card {
	return createCard({
		id: 'c1',
		createdAt,
		name: 'Nubank',
		limit,
		closingDay: 20,
		dueDay: 10,
		color: '#3B82F6'
	});
}

function purchaseOf(card: Card, amount: number, date = '2026-03-05') {
	return registerPurchase({
		id: `gasto-${amount}`,
		createdAt,
		card,
		date,
		description: 'Compra',
		amount,
		category: 'leisure'
	});
}

test('o uso de 79% é verde e a sobra é o limite menos o comprometido', () => {
	const card = cardWith(100000);
	const usage = cardUsage(card, [purchaseOf(card, 79000)]);
	expect(usage.used).toBe(79000);
	expect(usage.available).toBe(21000);
	expect(usage.percent).toBeCloseTo(79);
	expect(usage.state).toBe('green');
});

test('o uso de 80,01% é amarelo e o de 101% é vermelho', () => {
	const card = cardWith(100000);
	expect(cardUsage(card, [purchaseOf(card, 80010)]).state).toBe('yellow');
	expect(cardUsage(card, [purchaseOf(card, 101000)]).state).toBe('red');
});

test('exatamente 80% fica verde e exatamente 100% fica amarelo', () => {
	const card = cardWith(100000);
	const eighty = cardUsage(card, [purchaseOf(card, 80000)]);
	expect(eighty.percent).toBeCloseTo(80);
	expect(eighty.state).toBe('green');

	const hundred = cardUsage(card, [purchaseOf(card, 100000)]);
	expect(hundred.percent).toBeCloseTo(100);
	expect(hundred.state).toBe('yellow');
	expect(hundred.available).toBe(0);
});

test('o comprometido inclui parcelas futuras e desconta o pagamento', () => {
	const card = cardWith(100000);
	const installments = registerInstallmentPurchase({
		groupId: 'grupo',
		ids: ['p1', 'p2'],
		createdAt,
		card,
		date: '2026-03-05',
		description: 'Notebook',
		totalAmount: 60000,
		totalInstallments: 2,
		category: 'leisure'
	});
	const payment = payInvoice({
		id: 'pgto',
		createdAt,
		card,
		accountId: 'cc',
		date: '2026-04-10',
		amount: 30000,
		invoiceReference: '2026-03'
	});

	const usage = cardUsage(card, [...installments, payment]);
	expect(usage.used).toBe(30000);
	expect(usage.percent).toBeCloseTo(30);
	expect(usage.state).toBe('green');
});

test('o comprometido nunca é negativo quando o pagamento passa do gasto', () => {
	const card = cardWith(100000);
	const payment = payInvoice({
		id: 'pgto',
		createdAt,
		card,
		accountId: 'cc',
		date: '2026-04-10',
		amount: 50000,
		invoiceReference: '2026-03'
	});
	const usage = cardUsage(card, [payment]);
	expect(usage.used).toBe(0);
	expect(usage.percent).toBe(0);
	expect(usage.available).toBe(100000);
	expect(usage.state).toBe('green');
});

test('cartão sem limite positivo não divide por zero', () => {
	const card = cardWith(0);
	const usage = cardUsage(card, [purchaseOf(card, 5000)]);
	expect(usage.used).toBe(5000);
	expect(usage.percent).toBe(0);
	expect(usage.available).toBe(-5000);
	expect(usage.state).toBe('green');
});

test('o comprometido é o mesmo de generateSummary', () => {
	const card = cardWith(100000);
	const transactions = [
		purchaseOf(card, 30000, '2026-03-05'),
		purchaseOf(card, 20000, '2026-04-05'),
		payInvoice({
			id: 'pgto',
			createdAt,
			card,
			accountId: 'cc',
			date: '2026-04-10',
			amount: 10000,
			invoiceReference: '2026-03'
		})
	];
	const summary = generateSummary(card, transactions, '2026-04-15');
	expect(cardUsage(card, transactions).used).toBe(summary.usedLimit);
	expect(cardUsage(card, transactions).available).toBe(summary.availableLimit);
});
