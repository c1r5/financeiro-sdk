import { expect, test } from 'bun:test';
import { recordEntry } from './record-entry';
import type { Account } from './account';
import type { Transaction } from './transaction';
import { availableBalanceDelta, balanceAfterEach } from './available-balance';

const ACCOUNT_A = 'A';
const ACCOUNT_B = 'B';
const ACCOUNT_C = 'acc_c';
const CARD = 'card-1';

const accounts: Account[] = [
	{
		id: ACCOUNT_A,
		type: 'checking',
		name: 'Conta A',
		description: '',
		openingBalance: 100000,
		active: true,
		createdAt: '2026-01-01T00:00:00.000Z'
	},
	{
		id: ACCOUNT_B,
		type: 'savings',
		name: 'Conta B',
		description: '',
		openingBalance: 50000,
		active: true,
		createdAt: '2026-01-01T00:00:00.000Z'
	}
];

/**
 * Fixture da RFC-017 na ordem `created_at ASC, id ASC`. t7 tem `date` anterior
 * a t1 e entra por último porque a ordem é de `created_at`, não de `date`.
 */
const transactionsAsc: Transaction[] = [
	recordEntry({
		id: 't1',
		createdAt: '2026-12-01T09:00:00.000Z',
		date: '2026-12-01',
		description: 'Salário',
		type: 'income',
		amount: 20000,
		category: 'salary',
		accountId: ACCOUNT_A
	}),
	recordEntry({
		id: 't2',
		createdAt: '2026-12-02T09:00:00.000Z',
		date: '2026-12-02',
		description: 'Mercado',
		type: 'expense',
		amount: 15000,
		category: 'groceries',
		accountId: ACCOUNT_A
	}),
	recordEntry({
		id: 't3',
		createdAt: '2026-12-03T09:00:00.000Z',
		date: '2026-12-03',
		description: 'Reserva do mês',
		type: 'transfer',
		amount: 30000,
		category: 'transfer',
		accountId: ACCOUNT_A,
		destinationAccountId: ACCOUNT_B
	}),
	recordEntry({
		id: 't4',
		createdAt: '2026-12-04T09:00:00.000Z',
		date: '2026-12-04',
		description: 'Curso',
		type: 'card-expense',
		amount: 40000,
		category: 'education',
		accountId: CARD,
		cardId: CARD,
		invoiceReference: '2026-12'
	}),
	recordEntry({
		id: 't5',
		createdAt: '2026-12-05T09:00:00.000Z',
		date: '2026-12-05',
		description: 'Pix recebido',
		type: 'income',
		amount: 5000,
		category: 'freelance',
		accountId: ACCOUNT_B
	}),
	recordEntry({
		id: 't6',
		createdAt: '2026-12-06T09:00:00.000Z',
		date: '2026-12-06',
		description: 'Pgto fatura',
		type: 'invoice-payment',
		amount: 40000,
		category: 'credit-card',
		accountId: ACCOUNT_A,
		cardId: CARD,
		invoiceReference: '2026-12'
	})
];

test('o saldo após cada lançamento é o da fixture da RFC-017, com null no cartão', () => {
	const balances = balanceAfterEach(accounts, transactionsAsc);
	expect(transactionsAsc.map((t) => balances.get(t.id))).toEqual([
		120000,
		105000,
		75000,
		null,
		85000,
		35000
	]);
});

test('transferência devolve a origem após o débito e credita o destino seguinte', () => {
	const balances = balanceAfterEach(accounts, transactionsAsc);
	expect(balances.get('t3')).toBe(75000);
	expect(balances.get('t5')).toBe(85000);
});

test('a linha de cartão é null e não desloca o saldo das linhas seguintes', () => {
	const balances = balanceAfterEach(accounts, transactionsAsc);
	expect(balances.get('t4')).toBeNull();
	expect(balances.get('t5')).toBe(85000);
	expect(balances.get('t6')).toBe(35000);
});

test('a linha de poupança recebe número, inclusive quando é despesa de categoria savings', () => {
	const deposit = recordEntry({
		id: 'p1',
		createdAt: '2026-12-02T09:30:00.000Z',
		date: '2026-12-02',
		description: 'Aporte',
		type: 'expense',
		amount: 20000,
		category: 'savings',
		accountId: ACCOUNT_B
	});
	const transferBetweenSavings = recordEntry({
		id: 'p2',
		createdAt: '2026-12-03T09:30:00.000Z',
		date: '2026-12-03',
		description: 'Transferência interna',
		type: 'transfer',
		amount: 5000,
		category: 'transfer',
		accountId: ACCOUNT_B,
		destinationAccountId: ACCOUNT_B
	});
	const balances = balanceAfterEach(accounts, [deposit, transferBetweenSavings]);
	expect(balances.get('p1')).toBe(30000);
	expect(balances.get('p2')).toBe(25000);
});

test('contas inativas participam com o openingBalance e conta desconhecida começa em 0', () => {
	const inactive: Account = {
		id: ACCOUNT_C,
		type: 'checking',
		name: 'Antiga',
		description: '',
		openingBalance: 7000,
		active: false,
		createdAt: '2026-01-01T00:00:00.000Z'
	};
	const historical = recordEntry({
		id: 'h1',
		createdAt: '2026-12-01T09:00:00.000Z',
		date: '2026-12-01',
		description: 'Gasto antigo',
		type: 'expense',
		amount: 2000,
		category: 'other',
		accountId: ACCOUNT_C
	});
	const orphan = recordEntry({
		id: 'o1',
		createdAt: '2026-12-02T09:00:00.000Z',
		date: '2026-12-02',
		description: 'Conta apagada',
		type: 'income',
		amount: 3000,
		category: 'other',
		accountId: 'missing'
	});
	const balances = balanceAfterEach([...accounts, inactive], [historical, orphan]);
	expect(balances.get('h1')).toBe(5000);
	expect(balances.get('o1')).toBe(3000);
});

test('transferência para conta desconhecida debita a origem sem falhar', () => {
	const transfer = recordEntry({
		id: 'tr',
		createdAt: '2026-12-02T09:00:00.000Z',
		date: '2026-12-02',
		description: 'Reserva em conta nova',
		type: 'transfer',
		amount: 40000,
		category: 'transfer',
		accountId: ACCOUNT_A,
		destinationAccountId: 'missing'
	});
	const balances = balanceAfterEach(accounts, [transfer]);
	expect(balances.get('tr')).toBe(60000);
});

test('createdAt igual desempata por id lexicográfico, na ordem do chamador', () => {
	const sameInstant = '2026-12-02T09:00:00.000Z';
	const later = recordEntry({
		id: 'b',
		createdAt: sameInstant,
		date: '2026-12-02',
		description: 'Depois',
		type: 'expense',
		amount: 10000,
		category: 'food',
		accountId: ACCOUNT_A
	});
	const earlier = recordEntry({
		id: 'a',
		createdAt: sameInstant,
		date: '2026-12-02',
		description: 'Antes',
		type: 'expense',
		amount: 10000,
		category: 'food',
		accountId: ACCOUNT_A
	});
	const ordered = [earlier, later].sort(
		(x, y) => x.createdAt.localeCompare(y.createdAt) || x.id.localeCompare(y.id)
	);
	expect(ordered.map((t) => t.id)).toEqual(['a', 'b']);

	const balances = balanceAfterEach(accounts, ordered);
	expect(balances.get('a')).toBe(90000);
	expect(balances.get('b')).toBe(80000);
});

test('availableBalanceDelta segue a regra de caixa das contas correntes, com 0 no lugar do null', () => {
	const checkingIds = new Set([ACCOUNT_A]);
	expect(availableBalanceDelta(transactionsAsc[3] as Transaction, checkingIds)).toBe(0);
	expect(availableBalanceDelta(transactionsAsc[0] as Transaction, checkingIds)).toBe(20000);
	const transfer = recordEntry({
		id: 'tr',
		createdAt: '2026-12-02T09:00:00.000Z',
		date: '2026-12-02',
		description: 'Reserva do mês',
		type: 'transfer',
		amount: 40000,
		category: 'transfer',
		accountId: ACCOUNT_A,
		destinationAccountId: ACCOUNT_B
	});
	expect(availableBalanceDelta(transfer, new Set([ACCOUNT_A, ACCOUNT_B]))).toBe(0);
});
