import type { Card } from '../card/card';
import type { Account } from '../ledger/domain/account';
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
    assets: {
        ledger: number;
        manual: number;
        total: number;
    };
    liabilities: number;
    liabilityBreakdown: {
        cards: number;
        debts: number;
        total: number;
    };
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
export declare function netWorth(input: {
    accounts: Account[];
    cards: Card[];
    transactions: Transaction[];
    manualAssets: NetWorthAsset[];
    today: string;
    debts?: PlannedDebt[];
    excludeCards?: string[];
    excludeDebts?: boolean;
}): NetWorth;
/**
 * Variação contra a fotografia anterior. Sem anterior, `amount` e `bps` saem
 * nulos. `previous === 0` ainda devolve a diferença, mas `bps` fica nulo.
 * Anterior negativo inverte o sinal do percentual: queda num patrimônio
 * negativo aumenta os pontos-base.
 */
export declare function netWorthChange(current: number, previous: number | null): {
    amount: number | null;
    bps: number | null;
};
