import type { Cycle } from '../cycle/resolve';
/**
 * Avisos do limite, na ordem em que o CLI os emite. Todos já existiam no
 * `division daily` do financeiro-cli 0.4.3; o SDK só tipa os mesmos nove nomes.
 */
export type LimitWarning = 'no_income' | 'negative_remaining' | 'cycle_not_started' | 'cycle_ended' | 'missing_payment' | 'no_next_income' | 'debt_excess' | 'reserve_excess' | 'net_negative';
export interface LimitWarningInput {
    income: number;
    remaining: number;
    debtsExcess: number;
    reserveExcess: number;
    cycle: Pick<Cycle, 'start' | 'end' | 'daysRemaining'>;
    asOf: string;
    /** Recorrência de faixa dada como paga sem o lançamento vinculado. */
    missingPayment: boolean;
    /** O ciclo não tem salário algum depois da abertura. */
    noNextIncome: boolean;
}
/**
 * Avisos do ciclo, na ordem do CLI. `net_negative` só existe quando há excesso
 * a descontar: sem excesso o líquido é igual à sobra e `negative_remaining` já
 * cobre o caso.
 *
 * Sem renda o CLI não fala de excesso, embora `excess` seja aritmética pura e
 * tudo fique acima de um balde zerado: o teto zero não significa nada e
 * `no_income` já explica o ciclo. A supressão mora aqui, onde cada aviso é
 * decidido, e não em `excess`, que só soma e subtrai.
 */
export declare function limitWarnings(input: LimitWarningInput): LimitWarning[];
