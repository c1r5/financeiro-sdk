import type { SpendingBasis } from '../band/basis';
import { type Category } from '../categories/catalog';
import type { Forecast } from '../forecast/forecast';
import type { Transaction, TransactionCategory } from '../ledger/domain/transaction';
import type { Recurring } from '../recurring/recurring';
/**
 * Custo essencial da RFC-012, na ordem da RFC: moradia, contas, mercado,
 * alimentação, transporte, saúde, farmácia e educação. A lista é o padrão;
 * `essentialMonthly` aceita um recorte dela.
 */
export declare const ESSENTIAL_CATEGORIES: readonly TransactionCategory[];
/**
 * Ciclo fechado que entra na média. A janela é decidida pelo chamador; aqui só
 * chegam os ciclos cujo `end` já passou. O rótulo devolvido é `start..end`.
 */
export interface EssentialCycle {
    start: string;
    end: string;
}
export interface EssentialMonthlyInput {
    closedCycles: EssentialCycle[];
    transactions: Transaction[];
    recurrings: Recurring[];
    forecasts: Forecast[];
    categories: readonly string[];
    basis: SpendingBasis;
    catalog?: Category[];
}
export interface CategoryAverage {
    category: TransactionCategory;
    average: number;
}
export interface EssentialCycleSpend {
    start: string;
    end: string;
    spent: number;
}
export interface EssentialMonthlyResult {
    essentialMonthly: number;
    perCategory: CategoryAverage[];
    cycles: string[];
    perCycle: EssentialCycleSpend[];
}
/**
 * Custo essencial mensal médio nos ciclos fechados recebidos. Cada ciclo vira
 * uma janela própria e passa por `collectRealized`, a mesma coleta da faixa:
 * recorrência paga volta pelo valor real, pagamento de fatura não conta e
 * compra no cartão entra pela competência quando a base é `cash+card`. O filtro
 * pelas categorias essenciais acontece depois da coleta, sobre a lista que já
 * passou pela dedupe.
 *
 * `categories` restringe `ESSENTIAL_CATEGORIES`; lista vazia usa o padrão. Uma
 * categoria extra com fluxo de saída pode ser pedida e entra depois das da
 * RFC, na ordem do pedido. Sem ciclo nenhum a média é zero, não `NaN`: quem
 * decide que a base é desconhecida é `coverage`.
 */
export declare function essentialMonthly(input: EssentialMonthlyInput): EssentialMonthlyResult;
