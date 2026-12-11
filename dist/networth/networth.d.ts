import type { Card } from '../card/card';
import type { Account } from '../ledger/domain/account';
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
    assets: {
        ledger: number;
        manual: number;
        total: number;
    };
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
export declare function netWorth(input: {
    accounts: Account[];
    cards: Card[];
    transactions: Transaction[];
    manualAssets: NetWorthAsset[];
    today: string;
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
