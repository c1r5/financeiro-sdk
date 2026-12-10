import { expect, test } from 'bun:test';
import { createCard, registerPurchase, type Card } from './card';
import { invoiceDueInMonth } from './competence';

const createdAt = '2026-03-01T12:00:00.000Z';

function cardWith(closingDay: number, dueDay: number): Card {
	return createCard({
		id: 'c1',
		createdAt,
		name: 'Nubank',
		limit: 500000,
		closingDay,
		dueDay,
		color: '#3B82F6'
	});
}

test('a compra no dia do fechamento entra na fatura que fecha naquele dia', () => {
	const card = cardWith(20, 10);
	const purchase = registerPurchase({
		id: 'gasto',
		createdAt,
		card,
		date: '2026-03-20',
		description: 'Mercado',
		amount: 50000,
		category: 'groceries'
	});
	expect(purchase.invoiceReference).toBe('2026-03');

	const invoice = invoiceDueInMonth(card, [purchase], '2026-04', '2026-03-25');
	expect(invoice?.reference).toBe('2026-03');
	expect(invoice?.dueDate).toBe('2026-04-10');
	expect(invoiceDueInMonth(card, [purchase], '2026-03', '2026-03-25')).toBeNull();
});

test('a compra no dia seguinte entra na fatura seguinte', () => {
	const card = cardWith(20, 10);
	const purchase = registerPurchase({
		id: 'gasto',
		createdAt,
		card,
		date: '2026-03-21',
		description: 'Mercado',
		amount: 50000,
		category: 'groceries'
	});
	expect(purchase.invoiceReference).toBe('2026-04');

	expect(invoiceDueInMonth(card, [purchase], '2026-04', '2026-03-25')).toBeNull();
	const invoice = invoiceDueInMonth(card, [purchase], '2026-05', '2026-03-25');
	expect(invoice?.reference).toBe('2026-04');
	expect(invoice?.dueDate).toBe('2026-05-10');
});

test('o cartão que fecha dia 28 e vence dia 5 não inventa fatura de dezembro', () => {
	const card = cardWith(28, 5);
	const purchase = registerPurchase({
		id: 'gasto',
		createdAt,
		card,
		date: '2026-12-10',
		description: 'Mercado',
		amount: 50000,
		category: 'groceries'
	});
	expect(purchase.invoiceReference).toBe('2026-12');

	expect(invoiceDueInMonth(card, [purchase], '2026-12', '2026-12-11')).toBeNull();
	const invoice = invoiceDueInMonth(card, [purchase], '2027-01', '2026-12-11');
	expect(invoice?.reference).toBe('2026-12');
	expect(invoice?.dueDate).toBe('2027-01-05');
});

test('o mês sem vencimento devolve null mesmo com fatura de outro mês aberta', () => {
	const card = cardWith(28, 5);
	const november = registerPurchase({
		id: 'gasto-nov',
		createdAt,
		card,
		date: '2026-11-10',
		description: 'Mercado',
		amount: 30000,
		category: 'groceries'
	});
	const december = registerPurchase({
		id: 'gasto-dez',
		createdAt,
		card,
		date: '2026-12-10',
		description: 'Farmácia',
		amount: 20000,
		category: 'pharmacy'
	});
	const transactions = [november, december];

	expect(november.invoiceReference).toBe('2026-11');
	expect(december.invoiceReference).toBe('2026-12');

	const decemberDue = invoiceDueInMonth(card, transactions, '2026-12', '2026-12-11');
	expect(decemberDue?.reference).toBe('2026-11');
	expect(decemberDue?.dueDate).toBe('2026-12-05');
	expect(decemberDue?.balance).toBe(30000);

	const januaryDue = invoiceDueInMonth(card, transactions, '2027-01', '2026-12-11');
	expect(januaryDue?.reference).toBe('2026-12');
	expect(januaryDue?.balance).toBe(20000);

	expect(invoiceDueInMonth(card, transactions, '2026-10', '2026-12-11')).toBeNull();
	expect(invoiceDueInMonth(card, transactions, '2027-02', '2026-12-11')).toBeNull();
});
