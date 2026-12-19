/** Dívida planejada, em centavos, com a taxa mensal em pontos-base. */
export interface PlannedDebt {
    id: string;
    name: string;
    balance: number;
    monthlyRateBps: number;
    minimumPayment: number;
    active?: boolean;
    dueDay?: number;
    recurringId?: string;
}
export type PayoffStrategy = 'avalanche' | 'snowball';
/** Saldos e pagamentos de um mês, já depois dos juros e dos pagamentos. */
export interface PayoffMonth {
    month: number;
    balances: Record<string, number>;
    interest: number;
    paid: Record<string, number>;
}
export interface DebtPayoff {
    id: string;
    interestPaid: number;
    payoffMonth: number | null;
}
export interface BaselinePlan {
    months: number;
    payoffMonth: number | null;
    totalInterest: number;
}
export interface DebtScheduleMonth {
    month: number;
    payments: Record<string, number>;
    balances: Record<string, number>;
}
export interface PayoffPlan {
    /** Prioridade do mês 1, calculada com os saldos iniciais. */
    order: string[];
    totalInterest: number;
    payoffMonth: number | null;
    months: PayoffMonth[];
    /** Juros acumulados e mês de quitação por dívida ativa. */
    debts: DebtPayoff[];
    /** Mês, juros e quitação usando apenas os mínimos, sem reaplicar mínimo liberado. */
    baseline: BaselinePlan;
    /** IDs das dívidas ativas que não zeraram dentro do horizonte. */
    notRepayable: string[];
    /** Agenda de pagamentos mensais, com mês relativo iniciado em 1. */
    schedule: DebtScheduleMonth[];
}
/**
 * Simula a quitação mês a mês. `monthlySurplus` é o valor extra acima da soma
 * dos mínimos, como `--extra` na RFC-011: o orçamento do mês é
 * `soma(minimumPayment) + monthlySurplus`, e não o orçamento total.
 *
 * Cada mês cobra juros inteiros (`Math.floor`), paga o mínimo de cada dívida
 * aberta e joga a sobra na primeira da ordem até acabar. A ordem é recalculada
 * no início de cada mês, com os saldos já corrigidos pelos juros; a devolvida
 * em `order` é a do mês 1, com os saldos iniciais.
 *
 * A sobra não transborda para o mês seguinte: quando todas as dívidas fecham,
 * o que resta do orçamento fica parado. Dívida que não fecha dentro de
 * `maxMonths` (padrão 600) devolve `payoffMonth: null`; um mês em que nada é
 * pago e nenhuma dívida zera também é `null`, porque o estado se repete.
 * A saída acrescenta baseline de mínimos fixos, juros e mês de quitação por
 * dívida, IDs não reparáveis e agenda de pagamentos relativa por mês.
 */
export declare function simulatePayoff(input: {
    debts: PlannedDebt[];
    monthlySurplus: number;
    strategy: PayoffStrategy;
    maxMonths?: number;
}): PayoffPlan;
