import { type Category } from '../categories/catalog';
import type { TransactionCategory } from '../ledger/domain/transaction';
import { type BudgetStatus } from './state';
/** Um teto por categoria. `updatedAt` é carimbo do cliente, preservado como veio. */
export interface CategoryBudget {
    category: TransactionCategory;
    ceiling: number;
    updatedAt?: string;
}
/** Uma linha de gasto ou de comprometido já recortada pelo cliente. */
export interface SpentLine {
    category: TransactionCategory;
    amount: number;
}
export interface CategoryConsumption {
    category: TransactionCategory;
    ceiling: number;
    spent: number;
    committed: number;
    remaining: number;
    percent: number | null;
    status: BudgetStatus;
}
/**
 * Consumo de cada teto. O realizado e o comprometido chegam como linhas; a
 * soma é por categoria. Teto sem linha nenhuma continua na saída, com zero, e
 * a ordem é a da categoria, para o cliente não ter que reordenar.
 */
export declare function categoryConsumption(ceilings: CategoryBudget[], spent: SpentLine[], committed: SpentLine[], catalog?: Category[]): CategoryConsumption[];
/**
 * As linhas de gasto sem teto correspondente, na ordem recebida. O
 * agrupamento por categoria fica em `report.ts`; aqui a linha é preservada
 * porque o cliente pode querer o item, não só o total.
 */
export declare function unbudgetedCategories(spent: SpentLine[], ceilings: CategoryBudget[]): SpentLine[];
