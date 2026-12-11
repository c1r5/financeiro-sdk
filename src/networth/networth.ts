import { invoiceDueInMonth } from '../card/competence';
import type { Card } from '../card/card';
import type { Account } from '../ledger/domain/account';
import { calculateBalances } from '../ledger/domain/calculate-balances';
import type { Transaction } from '../ledger/domain/transaction';

export interface NetWorthAsset {
	id: string;
	name: string;
	kind: 'cash' | 'investment' | 'property' | 'vehicle' | 'other';
	value: number;
	active: boolean;
}

export interface BreakdownLine {
	id: string;
	name: string;
	amount: number;
	side: 'asset' | 'liability';
}

export interface NetWorth {
	net: number;
	assets: { ledger: number; manual: number; total: number };
	liabilities: number;
	breakdown: BreakdownLine[];
}

/**
 * Fotografia do patrimônio: caixa do razão, ativos manuais pelo valor
 * informado e passivo da fatura que vence no mês de `today`.
 *
 * O ledger é `calculateBalances`: abertura de corrente e poupança ativas mais
 * as linhas até `today`. Ativo manual inativo some da soma e da breakdown.
 * Cartão inativo também. Sem fatura com vencimento no mês, aquele cartão
 * contribui zero — `invoiceDueInMonth` devolve `null` e o patrimônio sobe.
 */
export function netWorth(input: {
	accounts: Account[];
	cards: Card[];
	transactions: Transaction[];
	manualAssets: NetWorthAsset[];
	today: string;
}): NetWorth {
	const balances = calculateBalances(input.accounts, input.transactions, input.today);
	const manuals = input.manualAssets.filter((asset) => asset.active);
	const month = input.today.slice(0, 7);
	const cards = input.cards.filter((card) => card.active);

	const breakdown: BreakdownLine[] = [
		...balances.accounts.map((row) => ({
			id: row.account.id,
			name: row.account.name,
			amount: row.balance,
			side: 'asset' as const
		})),
		...manuals.map((asset) => ({
			id: asset.id,
			name: asset.name,
			amount: asset.value,
			side: 'asset' as const
		}))
	];

	let liabilities = 0;
	for (const card of cards) {
		const invoice = invoiceDueInMonth(card, input.transactions, month, input.today);
		if (!invoice) continue;
		liabilities += invoice.balance;
		breakdown.push({
			id: card.id,
			name: card.name,
			amount: invoice.balance,
			side: 'liability'
		});
	}

	const ledger = balances.total;
	const manual = manuals.reduce((acc, asset) => acc + asset.value, 0);
	const total = ledger + manual;
	return {
		net: total - liabilities,
		assets: { ledger, manual, total },
		liabilities,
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
