import type { Account } from './account';
import { CivilDate } from './civil-date';
import type { Balances, AccountBalance } from './balances';
import type { Transaction } from './transaction';

/**
 * Saldo de cada conta ativa. Linha com `date` posterior a `today` permanece no
 * razão e não entra neste saldo. `gasto-cartao` não posta em conta bancária.
 */
export function calcularSaldos(accounts: Account[], transactions: Transaction[], today: string): Balances {
	const limit = CivilDate.from(today);
	const balanceMap = new Map<string, number>();
	for (const account of accounts) {
		if (account.active) {
			balanceMap.set(account.id, account.openingBalance);
		}
	}

	const sorted = [...transactions]
		.filter((t) => t.date <= limit.value)
		.sort((a, b) => {
			const dateOrder = a.date.localeCompare(b.date);
			if (dateOrder !== 0) return dateOrder;
			return a.createdAt.localeCompare(b.createdAt);
		});

	for (const t of sorted) {
		const currentBalance = balanceMap.get(t.accountId) ?? 0;

		switch (t.type) {
			case 'entrada':
				balanceMap.set(t.accountId, currentBalance + t.amount);
				break;
			case 'saida':
			case 'pagamento-fatura':
				balanceMap.set(t.accountId, currentBalance - t.amount);
				break;
			case 'gasto-cartao':
				break;
			case 'transferencia':
				balanceMap.set(t.accountId, currentBalance - t.amount);
				if (t.destinationAccountId) {
					const destinationBalance = balanceMap.get(t.destinationAccountId) ?? 0;
					balanceMap.set(t.destinationAccountId, destinationBalance + t.amount);
				}
				break;
		}
	}

	const activeAccounts = accounts.filter((c) => c.active);
	const accountBalances: AccountBalance[] = activeAccounts.map((account) => ({
		account,
		balance: balanceMap.get(account.id) ?? 0
	}));

	const totalChecking = accountBalances
		.filter((s) => s.account.type === 'corrente')
		.reduce((acc, s) => acc + s.balance, 0);

	const totalSavings = accountBalances
		.filter((s) => s.account.type === 'poupanca')
		.reduce((acc, s) => acc + s.balance, 0);

	return {
		accounts: accountBalances,
		totalChecking,
		totalSavings,
		total: totalChecking + totalSavings
	};
}
