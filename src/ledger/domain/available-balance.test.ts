import { expect, test } from 'bun:test';
import { recordEntry } from './record-entry';
import type { Account } from './account';
import type { Transaction } from './transaction';
import { availableBalanceDelta, balanceAfterEach } from './available-balance';

const CHECKING_A = 'conta_a';
const CHECKING_B = 'conta_b';
const SAVINGS = 'poupanca';
const CARD = 'cartao';

const accounts: Account[] = [
	{
		id: CHECKING_A,
		type: 'checking',
		name: 'Conta A',
		description: '',
		openingBalance: 100000,
		active: true,
		createdAt: '2026-01-01T00:00:00.000Z'
	},
	{
		id: CHECKING_B,
		type: 'checking',
		name: 'Conta B',
		description: '',
		openingBalance: 50000,
		active: true,
		createdAt: '2026-01-01T00:00:00.000Z'
	},
	{
		id: SAVINGS,
		type: 'savings',
		name: 'Reserva',
		description: '',
		openingBalance: 0,
		active: true,
		createdAt: '2026-01-01T00:00:00.000Z'
	}
];

/**
 * Ordem de chamador da fixture: `createdAt ASC, id ASC`, fixada à mão. t7 tem
 * `date` anterior a todos e entra por último porque a ordem é de `createdAt`,
 * não de `date`.
 */
const transactionsAsc: Transaction[] = [
	recordEntry({
		id: 't1',
		createdAt: '2026-11-02T09:00:00.000Z',
		date: '2026-11-02',
		description: 'Mercado',
		type: 'expense',
		amount: 30000,
		category: 'groceries',
		accountId: CHECKING_A
	}),
	recordEntry({
		id: 't2',
		createdAt: '2026-11-03T09:00:00.000Z',
		date: '2026-11-03',
		description: 'Conta de luz',
		type: 'expense',
		amount: 15000,
		category: 'utilities',
		accountId: CHECKING_B
	}),
	recordEntry({
		id: 't3',
		createdAt: '2026-11-04T09:00:00.000Z',
		date: '2026-11-04',
		description: 'Pgto fatura',
		type: 'invoice-payment',
		amount: 30000,
		category: 'credit-card',
		accountId: CHECKING_A,
		cardId: CARD,
		invoiceReference: '2026-11'
	}),
	recordEntry({
		id: 't4',
		createdAt: '2026-11-05T09:00:00.000Z',
		date: '2026-11-05',
		description: 'Farmácia no cartão',
		type: 'card-expense',
		amount: 20000,
		category: 'pharmacy',
		accountId: CARD,
		cardId: CARD,
		invoiceReference: '2026-12'
	}),
	recordEntry({
		id: 't5',
		createdAt: '2026-11-06T09:00:00.000Z',
		date: '2026-11-06',
		description: 'Pix recebido',
		type: 'income',
		amount: 10000,
		category: 'freelance',
		accountId: CHECKING_B
	}),
	recordEntry({
		id: 't6',
		createdAt: '2026-11-07T09:00:00.000Z',
		date: '2026-11-07',
		description: 'Aluguel',
		type: 'expense',
		amount: 50000,
		category: 'housing',
		accountId: CHECKING_A
	}),
	recordEntry({
		id: 't7',
		createdAt: '2026-12-07T09:00:00.000Z',
		date: '2026-11-01',
		description: 'Reembolso',
		type: 'income',
		amount: 1000,
		category: 'other',
		accountId: CHECKING_B
	})
];

test('o saldo após cada lançamento é o da fixture da issue, com null no cartão', () => {
	const balances = balanceAfterEach(accounts, transactionsAsc);
	expect(transactionsAsc.map((t) => balances.get(t.id))).toEqual([
		120000,
		105000,
		75000,
		null,
		85000,
		35000,
		36000
	]);
});

test('a linha de cartão é null e não desloca o saldo das linhas seguintes', () => {
	const balances = balanceAfterEach(accounts, transactionsAsc);
	expect(balances.get('t4')).toBeNull();
	expect(balances.get('t5')).toBe(85000);
	expect(35000 + 1000).toBe(balances.get('t7') as number);
});

test('a linha de poupança é null mesmo quando é despesa de categoria savings', () => {
	const deposit = recordEntry({
		id: 'p1',
		createdAt: '2026-11-02T09:30:00.000Z',
		date: '2026-11-02',
		description: 'Aporte',
		type: 'expense',
		amount: 20000,
		category: 'savings',
		accountId: SAVINGS
	});
	const transferBetweenSavings = recordEntry({
		id: 'p2',
		createdAt: '2026-11-03T09:30:00.000Z',
		date: '2026-11-03',
		description: 'Transferência interna',
		type: 'transfer',
		amount: 5000,
		category: 'transfer',
		accountId: SAVINGS,
		destinationAccountId: SAVINGS
	});
	const balances = balanceAfterEach(accounts, [deposit, transferBetweenSavings]);
	expect(balances.get('p1')).toBeNull();
	expect(balances.get('p2')).toBeNull();
});

test('despesa de categoria savings em conta corrente continua mexendo no caixa', () => {
	const withdraw = recordEntry({
		id: 'w1',
		createdAt: '2026-11-02T09:00:00.000Z',
		date: '2026-11-02',
		description: 'Reserva do mês',
		type: 'expense',
		amount: 25000,
		category: 'savings',
		accountId: CHECKING_A
	});
	expect(balanceAfterEach(accounts, [withdraw]).get('w1')).toBe(125000);
});

test('a transferência de corrente para poupança tira do caixa e tem número', () => {
	const transfer = recordEntry({
		id: 'tr',
		createdAt: '2026-11-02T09:00:00.000Z',
		date: '2026-11-02',
		description: 'Reserva do mês',
		type: 'transfer',
		amount: 40000,
		category: 'transfer',
		accountId: CHECKING_A,
		destinationAccountId: SAVINGS
	});
	expect(balanceAfterEach(accounts, [transfer]).get('tr')).toBe(110000);
});

test('createdAt igual desempata por id lexicográfico, na ordem do chamador', () => {
	const sameInstant = '2026-11-02T09:00:00.000Z';
	const later = recordEntry({
		id: 'b',
		createdAt: sameInstant,
		date: '2026-11-02',
		description: 'Depois',
		type: 'expense',
		amount: 10000,
		category: 'food',
		accountId: CHECKING_A
	});
	const earlier = recordEntry({
		id: 'a',
		createdAt: sameInstant,
		date: '2026-11-02',
		description: 'Antes',
		type: 'expense',
		amount: 10000,
		category: 'food',
		accountId: CHECKING_A
	});
	const ordered = [earlier, later].sort(
		(x, y) => x.createdAt.localeCompare(y.createdAt) || x.id.localeCompare(y.id)
	);
	expect(ordered.map((t) => t.id)).toEqual(['a', 'b']);

	const balances = balanceAfterEach(accounts, ordered);
	expect(balances.get('a')).toBe(140000);
	expect(balances.get('b')).toBe(130000);
});

test('availableBalanceDelta segue a mesma regra, com 0 no lugar do null', () => {
	const checkingIds = new Set([CHECKING_A, CHECKING_B]);
	const balances = balanceAfterEach(accounts, transactionsAsc);
	let accumulated = 150000;
	for (const t of transactionsAsc) {
		const delta = availableBalanceDelta(t, checkingIds);
		expect(typeof delta).toBe('number');
		const after = balances.get(t.id);
		if (after === null) {
			expect(delta).toBe(0);
			continue;
		}
		accumulated += delta;
		expect(after).toBe(accumulated);
	}
});

test('availableBalanceDelta continua 0 para cartão e não muda o número de ninguém', () => {
	const checkingIds = new Set([CHECKING_A, CHECKING_B]);
	const card = transactionsAsc.find((t) => t.id === 't4') as Transaction;
	expect(availableBalanceDelta(card, checkingIds)).toBe(0);
	const income = transactionsAsc.find((t) => t.id === 't5') as Transaction;
	expect(availableBalanceDelta(income, checkingIds)).toBe(10000);
});
