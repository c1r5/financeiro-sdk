export type RolloverMode = 'none' | 'surplus' | 'full';
/** Um mês da janela: o gasto de caixa e o comprometido até o fim do ciclo. */
export interface RolloverMonth {
    month: string;
    spent: number;
    committed: number;
}
export interface RolloverInput {
    mode: RolloverMode;
    baseCeiling: number;
    /** Limite do carry que entra no mês seguinte; padrão `baseCeiling`. */
    cap?: number;
    startMonth: string;
    asOfMonth: string;
    /** Ordenado por mês, crescente. Mês ausente no meio conta como zero. */
    history: RolloverMonth[];
}
export interface RolloverBalance {
    carryIn: number;
    available: number;
    carryOut: number;
}
/**
 * Envelope da categoria no mês `asOfMonth`. O `cap` limita o carry que entra no
 * mês seguinte, não a soma acumulada: a sobra de um mês nunca abre o próximo com
 * mais que o `cap`, e o estouro passa adiante inteiro. `cap: 0` desliga a sobra
 * sem desligar o estouro de `full`.
 *
 * A janela começa no primeiro mês de `history` (ou no próprio `asOfMonth`, se
 * ele vier antes), e esse mês abre com carry zero. Todo mês anterior a
 * `startMonth` também abre com zero, o que cobre `startMonth` no futuro em
 * relação ao mês consultado. Mês sem linha em `history` entra com gasto e
 * comprometido zero, sem quebrar a cadeia; por isso `asOfMonth` ausente devolve
 * um mês zerado encadeado depois do último mês presente.
 */
export declare function rolloverBalance(input: RolloverInput): RolloverBalance;
