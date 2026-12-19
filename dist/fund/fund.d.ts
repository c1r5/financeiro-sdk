import type { Recurring } from '../recurring/recurring';
/** Um movimento do fundo. O `kind` carrega a direção e `amount` é a magnitude. */
export interface FundMovement {
    id?: string;
    date: string;
    amount: number;
    kind: 'accrue' | 'deposit' | 'spend' | 'adjust';
    transactionId?: string;
    note?: string;
}
/**
 * Provisão para despesa irregular: alvo, vencimento e movimentos. O saldo não
 * mora aqui, é sempre derivado por `fundStatus`.
 */
export interface Fund {
    id: string;
    name: string;
    category: string;
    target: number;
    due: string;
    start: string;
    accountId?: string;
    active: boolean;
    createdAt?: string;
    updatedAt?: string;
    movements: FundMovement[];
}
/**
 * Provisão do fundo em `asOf`, derivada dos movimentos. `funded` soma o que
 * entrou e subtrai o que saiu; `remaining` pode ficar negativo quando o gasto
 * passou do aporte, para o estouro não sumir.
 *
 * A contagem começa em `asOf`: o aporte olha os meses que ainda restam, não os
 * já passados. `start` entra na entrada porque o cliente o exibe, mas não pesa
 * na conta.
 *
 * Movimento pode chegar das duas formas: com `kind`, onde o valor é magnitude,
 * como no `Money`; ou só com data e valor já sinalizado, onde o gasto é
 * negativo. A segunda forma aceita os movimentos do fundo sem remapear.
 */
export interface FundAccrual {
    funded: number;
    spent: number;
    balance: number;
    remaining: number;
    monthsLeft: number;
    monthlyNeeded: number;
    progressBps: number;
    status: 'funding' | 'met' | 'overdue' | 'overspent';
    warnings: Array<'fund_overspent'>;
}
export declare function fundAccrual(input: {
    target: number;
    due: string;
    start: string;
    movements: Array<{
        date: string;
        amount: number;
        kind?: FundMovement['kind'];
    }>;
    asOf: string;
}): {
    funded: number;
    remaining: number;
    monthlySuggestion: number;
    monthsLeft: number;
};
/**
 * Gasto do fundo: devolve um fundo novo com o movimento anexado, sem tocar no
 * recebido. O gasto é dado do cliente, então não gera lançamento nem entra na
 * faixa; `collectRealized` continua sendo a única regra de gasto.
 */
export declare function fundAccrue(fund: Fund, amount: number, date: string, movementId: string, note?: string): {
    fund: Fund;
    movement: FundMovement;
};
export declare function fundSpend(fund: Fund, amount: number, date: string, movementId?: string, note?: string, transactionId?: string): {
    fund: Fund;
    movement: FundMovement;
};
/**
 * Dica, não bloqueio: o fundo e a recorrência podem planejar o mesmo gasto duas
 * vezes. Compara com as recorrências ativas da mesma categoria, sem diferenciar
 * caixa e sem depender de locale.
 */
export declare function possibleDuplicate(name: string, category: string, activeRecurrings: Recurring[]): boolean;
export declare function fundStatus(fund: Fund, asOf: string): FundAccrual;
