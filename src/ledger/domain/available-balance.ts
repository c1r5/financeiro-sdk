import type { Account } from './account';
import type { Transaction } from './transaction';

/**
 * Efeito da linha no caixa (contas corrente), ou `null` quando a linha não
 * posta em conta corrente nenhuma: compra no cartão, lançamento em conta de
 * poupança, transferência entre duas contas que não são corrente. Poupança não
 * é caixa; `invoice-payment` é, porque debita a conta corrente.
 *
 * Transferência corrente para corrente devolve `0`: a linha mexe no caixa,
 * ainda que o total não mude.
 */
function cashEffect(t: Transaction, checkingIds: Set<string>): number | null {
	if (t.type === 'card-expense') return null;
	const sourceIsChecking = checkingIds.has(t.accountId);
	if (t.type === 'transfer') {
		const destinationIsChecking =
			t.destinationAccountId != null && checkingIds.has(t.destinationAccountId);
		if (!sourceIsChecking && !destinationIsChecking) return null;
		if (!sourceIsChecking) return t.amount;
		if (!destinationIsChecking) return -t.amount;
		return 0;
	}
	if (!sourceIsChecking) return null;
	if (t.type === 'income') return t.amount;
	return -t.amount;
}

/**
 * Efeito da linha no saldo disponível como número, com `0` para a linha que não
 * mexe no caixa. É a mesma regra de `balanceAfterEach`, vista sem o `null`.
 */
export function availableBalanceDelta(t: Transaction, checkingIds: Set<string>): number {
	return cashEffect(t, checkingIds) ?? 0;
}

/**
 * Saldo do caixa logo após cada lançamento, na ordem recebida, com `null` para
 * a linha que não mexe no caixa. Inclui linha futura: quem chama decide o
 * recorte. A ordem é contrato de quem chama: `createdAt ASC, id ASC`.
 */
export function balanceAfterEach(
	accounts: Account[],
	transactionsAsc: Transaction[]
): Map<string, number | null> {
	const checkingIds = new Set(
		accounts.filter((c) => c.active && c.type === 'checking').map((c) => c.id)
	);
	let accumulated = accounts
		.filter((c) => c.active && c.type === 'checking')
		.reduce((acc, c) => acc + c.openingBalance, 0);

	const map = new Map<string, number | null>();
	for (const t of transactionsAsc) {
		const effect = cashEffect(t, checkingIds);
		if (effect === null) {
			map.set(t.id, null);
			continue;
		}
		accumulated += effect;
		map.set(t.id, accumulated);
	}
	return map;
}
