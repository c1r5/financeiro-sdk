import { expect, test } from 'bun:test';
import { recordEntry } from '../ledger/domain/record-entry';
import type { Transaction } from '../ledger/domain/transaction';
import { createCard, registerInstallmentPurchase, payInvoice } from './card';
import { installmentImpact } from './installment';

const createdAt = '2026-01-01T12:00:00.000Z';

function cardClosingOn(closingDay: number) {
	return createCard({
		id: 'card_x',
		createdAt,
		name: 'Nubank',
		limit: 500000,
		closingDay,
		dueDay: 10,
		color: '#3B82F6'
	});
}

test('compra em 31/01 em 3 vezes põe a primeira parcela na referência de fevereiro', () => {
	const card = cardClosingOn(25);
	const purchase = registerInstallmentPurchase({
		groupId: 'purchase_1',
		ids: ['line_1', 'line_2', 'line_3'],
		createdAt,
		card,
		date: '2026-01-31',
		description: 'Notebook',
		totalAmount: 30000,
		totalInstallments: 3,
		category: 'leisure'
	});
	expect(purchase.map((line) => line.invoiceReference)).toEqual([
		'2026-02',
		'2026-03',
		'2026-04'
	]);

	const impact = installmentImpact({
		installments: purchase,
		cycle: { start: '2026-02-01', end: '2026-02-28' },
		asOf: '2026-02-01'
	});
	expect(impact.total).toBe(10000);
	expect(impact.byReference).toEqual([{ reference: '2026-02', amount: 10000 }]);
	expect(impact.days).toBe(28);
	expect(impact.dailyCost).toBe(358);
});

test('compra no dia do fechamento põe a primeira parcela no mesmo mês', () => {
	const card = cardClosingOn(25);
	const purchase = registerInstallmentPurchase({
		groupId: 'purchase_1',
		ids: ['line_1', 'line_2'],
		createdAt,
		card,
		date: '2026-01-25',
		description: 'Cadeira',
		totalAmount: 20000,
		totalInstallments: 2,
		category: 'housing'
	});
	expect(purchase.map((line) => line.invoiceReference)).toEqual(['2026-01', '2026-02']);

	const january = installmentImpact({
		installments: purchase,
		cycle: { start: '2026-01-01', end: '2026-01-31' },
		asOf: '2026-01-26'
	});
	expect(january.byReference).toEqual([{ reference: '2026-01', amount: 10000 }]);
	expect(january.days).toBe(6);
	expect(january.dailyCost).toBe(1667);
});

test('o resto de centavos vai para a última parcela', () => {
	const card = cardClosingOn(25);
	const purchase = registerInstallmentPurchase({
		groupId: 'purchase_1',
		ids: ['line_1', 'line_2', 'line_3'],
		createdAt,
		card,
		date: '2026-01-10',
		description: 'Fone',
		totalAmount: 10000,
		totalInstallments: 3,
		category: 'leisure'
	});
	expect(purchase.map((line) => line.amount)).toEqual([3333, 3333, 3334]);

	const impact = installmentImpact({
		installments: purchase,
		cycle: { start: '2026-01-01', end: '2026-03-31' },
		asOf: '2026-01-01'
	});
	expect(impact.total).toBe(10000);
	expect(impact.byReference).toEqual([
		{ reference: '2026-01', amount: 3333 },
		{ reference: '2026-02', amount: 3333 },
		{ reference: '2026-03', amount: 3334 }
	]);
});

test('parcela no último dia do ciclo dá um dia restante e custo diário igual ao total', () => {
	const card = cardClosingOn(25);
	const purchase = registerInstallmentPurchase({
		groupId: 'purchase_1',
		ids: ['line_1', 'line_2'],
		createdAt,
		card,
		date: '2026-03-10',
		description: 'Monitor',
		totalAmount: 60000,
		totalInstallments: 2,
		category: 'leisure'
	});

	const impact = installmentImpact({
		installments: purchase,
		cycle: { start: '2026-03-01', end: '2026-03-31' },
		asOf: '2026-03-31'
	});
	expect(impact.total).toBe(30000);
	expect(impact.days).toBe(1);
	expect(impact.dailyCost).toBe(30000);
});

test('a competência de fora do ciclo não entra no total nem no agrupamento', () => {
	const card = cardClosingOn(25);
	const purchase = registerInstallmentPurchase({
		groupId: 'purchase_1',
		ids: ['line_1', 'line_2', 'line_3'],
		createdAt,
		card,
		date: '2026-01-20',
		description: 'Sofá',
		totalAmount: 90000,
		totalInstallments: 3,
		category: 'housing'
	});
	expect(purchase.map((line) => line.invoiceReference)).toEqual([
		'2026-01',
		'2026-02',
		'2026-03'
	]);

	const impact = installmentImpact({
		installments: purchase,
		cycle: { start: '2026-03-01', end: '2026-03-31' },
		asOf: '2026-03-15'
	});
	expect(impact.byReference).toEqual([{ reference: '2026-03', amount: 30000 }]);
	expect(impact.total).toBe(30000);
	expect(impact.days).toBe(17);
	expect(impact.dailyCost).toBe(1765);
});

test('o agrupamento sai em ordem ascendente de referência', () => {
	const card = cardClosingOn(25);
	const march = registerInstallmentPurchase({
		groupId: 'purchase_1',
		ids: ['line_1', 'line_2'],
		createdAt,
		card,
		date: '2026-03-10',
		description: 'Geladeira',
		totalAmount: 40000,
		totalInstallments: 2,
		category: 'housing'
	});
	const april = registerInstallmentPurchase({
		groupId: 'purchase_2',
		ids: ['line_3'],
		createdAt,
		card,
		date: '2026-04-10',
		description: 'Fogão',
		totalAmount: 15000,
		totalInstallments: 1,
		category: 'housing'
	});

	const impact = installmentImpact({
		installments: [...april, ...march],
		cycle: { start: '2026-03-01', end: '2026-04-30' },
		asOf: '2026-03-01'
	});
	expect(impact.byReference).toEqual([
		{ reference: '2026-03', amount: 20000 },
		{ reference: '2026-04', amount: 35000 }
	]);
	expect(impact.total).toBe(55000);
});

test('lançamento sem referência e lançamento que não é parcela ficam de fora', () => {
	const card = cardClosingOn(25);
	const purchase = registerInstallmentPurchase({
		groupId: 'purchase_1',
		ids: ['line_1'],
		createdAt,
		card,
		date: '2026-03-10',
		description: 'Mesa',
		totalAmount: 20000,
		totalInstallments: 1,
		category: 'housing'
	});
	const withoutReference = recordEntry({
		id: 'line_2',
		createdAt,
		date: '2026-03-11',
		description: 'Compra sem competência',
		type: 'card-expense',
		amount: 5000,
		category: 'other',
		accountId: 'card_x',
		cardId: 'card_x'
	});
	const payment = payInvoice({
		id: 'line_3',
		createdAt,
		card,
		accountId: 'acc_a',
		date: '2026-04-10',
		amount: 20000,
		invoiceReference: '2026-03'
	});
	const cash = recordEntry({
		id: 'line_4',
		createdAt,
		date: '2026-03-12',
		description: 'Mercado',
		type: 'expense',
		amount: 7000,
		category: 'groceries',
		accountId: 'acc_a'
	});

	const all: Transaction[] = [purchase[0], withoutReference, payment, cash];
	const impact = installmentImpact({
		installments: all,
		cycle: { start: '2026-03-01', end: '2026-03-31' },
		asOf: '2026-03-01'
	});
	expect(impact.byReference).toEqual([{ reference: '2026-03', amount: 20000 }]);
	expect(impact.total).toBe(20000);
});

test('consulta depois do fim do ciclo zera os dias e o custo diário', () => {
	const card = cardClosingOn(25);
	const purchase = registerInstallmentPurchase({
		groupId: 'purchase_1',
		ids: ['line_1'],
		createdAt,
		card,
		date: '2026-03-10',
		description: 'Mesa',
		totalAmount: 20000,
		totalInstallments: 1,
		category: 'housing'
	});
	const cycle = { start: '2026-03-01', end: '2026-03-31' };

	const impact = installmentImpact({ installments: purchase, cycle, asOf: '2026-04-01' });
	expect(impact.days).toBe(0);
	expect(impact.dailyCost).toBe(0);
	expect(impact.total).toBe(20000);
});

test('consulta antes do início do ciclo conta o ciclo inteiro', () => {
	const card = cardClosingOn(25);
	const purchase = registerInstallmentPurchase({
		groupId: 'purchase_1',
		ids: ['line_1'],
		createdAt,
		card,
		date: '2026-03-10',
		description: 'Mesa',
		totalAmount: 20000,
		totalInstallments: 1,
		category: 'housing'
	});
	const cycle = { start: '2026-03-01', end: '2026-03-31' };

	const impact = installmentImpact({ installments: purchase, cycle, asOf: '2026-02-20' });
	expect(impact.days).toBe(31);
	expect(impact.dailyCost).toBe(646);
});
