import { expect, test } from 'bun:test';
import { DomainError } from '../ledger/domain/error';
import {
	calcularFaturaReferencia,
	calcularVencimento,
	criarCartao,
	criarValorBase,
	gerarFatura,
	registrarGasto,
	registrarGastoParcelado,
	registrarPagamento
} from './card';

test('a fatura fecha no dia, vence no mês certo e a parcela guarda o resíduo', () => {
	const createdAt = '2026-03-01T12:00:00.000Z';
	const card = criarCartao({
		id: 'c1',
		createdAt,
		name: 'Nubank',
		limit: 500000,
		closingDay: 20,
		dueDay: 10,
		color: '#3B82F6'
	});

	expect(calcularFaturaReferencia('2026-03-20', card)).toBe('2026-03');
	expect(calcularFaturaReferencia('2026-03-21', card)).toBe('2026-04');
	expect(calcularVencimento(card, '2026-03')).toBe('2026-04-10');
	expect(
		calcularVencimento(
			{ ...card, closingDay: 5, dueDay: 31 },
			'2026-02'
		)
	).toBe('2026-02-28');

	const base = criarValorBase({
		id: 'base',
		createdAt,
		card,
		reference: '2026-03',
		amount: 100000
	});
	const expense = registrarGasto({
		id: 'gasto',
		createdAt,
		card,
		date: '2026-03-05',
		description: 'Mercado',
		amount: 50000,
		category: 'groceries'
	});
	const payment = registrarPagamento({
		id: 'pgto',
		createdAt,
		card,
		accountId: 'cc',
		date: '2026-04-10',
		amount: 20000,
		invoiceReference: '2026-03'
	});
	expect(expense.invoiceReference).toBe('2026-03');
	expect(expense.type).toBe('card-expense');
	expect(payment.type).toBe('invoice-payment');
	expect(payment.category).toBe('credit-card');
	expect(payment.description).toBe('Pgto fatura Nubank - 2026-03');
	expect(payment.accountId).toBe('cc');

	const openInvoice = gerarFatura(card, [base, expense, payment], '2026-03', '2026-03-19');
	expect(openInvoice.closed).toBe(false);
	expect(openInvoice.totalExpenses).toBe(150000);
	expect(openInvoice.totalPayments).toBe(20000);
	expect(openInvoice.balance).toBe(130000);
	expect(openInvoice.expectedAmount).toBe(100000);
	expect(openInvoice.dueDate).toBe('2026-04-10');

	const closed = gerarFatura(card, [base, expense, payment], '2026-03', '2026-03-20');
	expect(closed.closed).toBe(true);

	const installments = registrarGastoParcelado({
		groupId: 'grupo',
		ids: ['p1', 'p2', 'p3'],
		createdAt,
		card,
		date: '2026-03-05',
		description: 'Notebook',
		totalAmount: 100,
		totalInstallments: 3,
		category: 'leisure'
	});
	expect(installments.map((p) => p.amount)).toEqual([33, 33, 34]);
	expect(installments.map((p) => p.invoiceReference)).toEqual(['2026-03', '2026-04', '2026-05']);
	expect(installments[2].installment).toEqual({ current: 3, total: 3 });
	expect(installments[0].installmentGroupId).toBe('grupo');
	expect(installments.reduce((s, p) => s + p.amount, 0)).toBe(100);

	expect(() =>
		registrarGastoParcelado({
			groupId: 'grupo',
			ids: ['p1'],
			createdAt,
			card,
			date: '2026-03-05',
			description: 'Notebook',
			totalAmount: 100,
			totalInstallments: 3,
			category: 'leisure'
		})
	).toThrow(DomainError);
});
