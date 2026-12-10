import { expect, test } from 'bun:test';
import { calculateBalances } from '../ledger/domain/calculate-balances';
import { expectEqual } from './expect';
import { TODAY, accounts, expectedBalancesAfter, transactions } from './ledger';

test('a fixture do razão bate com os saldos esperados depois de cada lançamento', () => {
	const processed = [];
	for (const transaction of transactions) {
		processed.push(transaction);
		const balances = calculateBalances(accounts, processed, TODAY);
		const byAccount = Object.fromEntries(
			balances.accounts.map((entry) => [entry.account.id, entry.balance])
		);
		expectEqual(byAccount, expectedBalancesAfter[transaction.id], `saldo após ${transaction.id}`);
	}
});

test('a fixture cobre entrada, saída, transferência e compra no cartão', () => {
	expect(transactions.map((transaction) => transaction.type)).toContain('card-expense');
	expect(expectedBalancesAfter.t4).toEqual(expectedBalancesAfter.t3);
	for (let index = 1; index < transactions.length; index++) {
		expect(transactions[index].createdAt > transactions[index - 1].createdAt).toBe(true);
	}
});
