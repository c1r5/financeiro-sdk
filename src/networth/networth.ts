import { generateInvoice } from '../card/card';
import type { Card } from '../card/card';
import type { Account } from '../ledger/domain/account';
import { calculateBalances } from '../ledger/domain/calculate-balances';
import type { Transaction } from '../ledger/domain/transaction';
import type { PlannedDebt } from '../debt/plan';

export interface NetWorthAsset {
	id: string;
	name: string;
	kind: 'cash' | 'investment' | 'property' | 'vehicle' | 'other';
	value: number;
	active: boolean;
	acquiredOn?: string;
	note?: string;
}

export interface BreakdownLine {
	id: string;
	name: string;
	amount: number;
	side: 'asset' | 'liability';
	source?: 'account' | 'asset' | 'card' | 'debt';
	kind?: NetWorthAsset['kind'];
}

export interface NetWorth {
	net: number;
	assets: { ledger: number; manual: number; total: number };
	liabilities: number;
	liabilityBreakdown: { cards: number; debts: number; total: number };
	breakdown: BreakdownLine[];
}

/**
 * Fotografia do patrimônio na data `today`: saldos do ledger, ativos manuais,
 * faturas de cartão com vencimento no mês e dívidas ativas do plano.
 *
 * `liabilities` continua sendo o total escalar para compatibilidade;
 * `liabilityBreakdown` separa cartões e dívidas. `excludeCards` remove do
 * passivo somente os ids listados e `excludeDebts` remove todas as dívidas.
 * Linhas de passivo na composição têm valor negativo. Snapshot é persistido
 * separadamente para que esta função permaneça pura.
 */
export function netWorth(input: {
	accounts: Account[];
	cards: Card[];
	transactions: Transaction[];
	manualAssets: NetWorthAsset[];
	today: string;
	debts?: PlannedDebt[];
	excludeCards?: string[];
	excludeDebts?: boolean;
}): NetWorth {
	const balances = calculateBalances(input.accounts, input.transactions, input.today);
	const manuals = input.manualAssets.filter((asset) => asset.active);
	const excludedCards = new Set(input.excludeCards ?? []);
	const cards = input.cards.filter((card) => card.active && !excludedCards.has(card.id));
	const debts = input.excludeDebts ? [] : (input.debts ?? []).filter((debt) => debt.active !== false);

	const breakdown: BreakdownLine[] = [
		...balances.accounts.map((row) => ({
			id: row.account.id,
			name: row.account.name,
			amount: row.balance,
			side: 'asset' as const,
			source: 'account' as const
		})),
		...manuals.map((asset) => ({
			id: asset.id,
			name: asset.name,
			amount: asset.value,
			side: 'asset' as const,
			source: 'asset' as const,
			kind: asset.kind
		}))
	];

	let cardLiabilities = 0;
	for (const card of cards) {
		const references = [...new Set(input.transactions
			.filter((transaction) => transaction.cardId === card.id && transaction.invoiceReference)
			.map((transaction) => transaction.invoiceReference!))].sort();
		for (const reference of references) {
			const invoice = generateInvoice(card, input.transactions, reference, input.today);
			if (!invoice.closed || invoice.balance <= 0) continue;
			cardLiabilities += invoice.balance;
			breakdown.push({
				id: card.id,
				name: card.name,
				amount: -invoice.balance,
				side: 'liability',
				source: 'card'
			});
		}
	}
	const debtLiabilities = debts.reduce((total, debt) => total + debt.balance, 0);
	for (const debt of debts) {
		breakdown.push({
			id: debt.id,
			name: debt.name,
			amount: -debt.balance,
			side: 'liability',
			source: 'debt'
		});
	}

	const liabilities = cardLiabilities + debtLiabilities;
	const ledger = balances.total;
	const manual = manuals.reduce((acc, asset) => acc + asset.value, 0);
	const total = ledger + manual;
	return {
		net: total - liabilities,
		assets: { ledger, manual, total },
		liabilities,
		liabilityBreakdown: { cards: cardLiabilities, debts: debtLiabilities, total: liabilities },
		breakdown
	};
}

/**
 * Variação contra a fotografia anterior. Sem anterior, `amount` e `bps` saem
 * nulos. `previous === 0` ainda devolve a diferença, mas `bps` fica nulo.
 * Anterior negativo inverte o sinal do percentual: queda num patrimônio
 * negativo aumenta os pontos-base.
 */
export function netWorthChange(
	current: number,
	previous: number | null
): { amount: number | null; bps: number | null } {
	if (previous === null) return { amount: null, bps: null };
	const amount = current - previous;
	return {
		amount,
		bps: previous !== 0 ? Math.round((amount * 10000) / previous) : null
	};
}
