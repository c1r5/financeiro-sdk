import type { BudgetStatus } from './state';
import type { CategoryConsumption, SpentLine } from './consumption';
/** O total dos tetos, somado como o `budget show` do CLI soma. */
export interface BudgetSummary {
    ceiling: number;
    spent: number;
    committed: number;
    remaining: number;
    percent: number | null;
    status: BudgetStatus;
}
/** O total herda o pior status da linha: um estouro não se dilui na soma. */
export declare function budgetSummary(categories: CategoryConsumption[]): BudgetSummary;
/**
 * As linhas do teto, só texto: sem cor, sem cursor e sem terminal. Quem
 * formata por modo (texto, itens ou JSON) é o cliente; aqui a saída é uma array
 * de strings pronta para `console.log` ou para uma célula de tabela.
 */
export declare function budgetText(input: {
    categories: CategoryConsumption[];
    unbudgeted: SpentLine[];
}): string[];
