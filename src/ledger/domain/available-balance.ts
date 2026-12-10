import type { Account } from './account';
import type { Transaction } from './transaction';

/**
 * Efeito da linha no saldo disponível. Poupança fica de fora. Transferência
 * só altera esse saldo quando cruza corrente e poupança. `gasto-cartao` não
 * altera saldo bancário.
 */
export function deltaSaldoDisponivel(t: Transaction, checkingIds: Set<string>): number {
	if (t.type === 'entrada') return checkingIds.has(t.accountId) ? t.amount : 0;
	if (t.type === 'saida' || t.type === 'pagamento-fatura') {
		return checkingIds.has(t.accountId) ? -t.amount : 0;
	}
	if (t.type === 'transferencia') {
		const sourceIsChecking = checkingIds.has(t.accountId);
		const destinationIsChecking = t.destinationAccountId != null && checkingIds.has(t.destinationAccountId);
		if (sourceIsChecking && !destinationIsChecking) return -t.amount;
		if (!sourceIsChecking && destinationIsChecking) return t.amount;
	}
	return 0;
}

/**
 * Saldo disponível (contas corrente) logo após cada lançamento, na ordem
 * recebida. Inclui linha futura: quem chama decide o recorte.
 */
export function calcularSaldoDisponivelAposCada(
	accounts: Account[],
	transactionsAsc: Transaction[]
): Map<string, number> {
	const checkingIds = new Set(
		accounts.filter((c) => c.active && c.type === 'corrente').map((c) => c.id)
	);
	let accumulated = accounts
		.filter((c) => c.active && c.type === 'corrente')
		.reduce((acc, c) => acc + c.openingBalance, 0);

	const map = new Map<string, number>();
	for (const t of transactionsAsc) {
		accumulated += deltaSaldoDisponivel(t, checkingIds);
		map.set(t.id, accumulated);
	}
	return map;
}
