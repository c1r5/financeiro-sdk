export type CategoryFlow = 'income' | 'expense';
export interface Category {
    value: string;
    label?: string;
    flow: CategoryFlow[];
    group?: 'debt';
    builtin: boolean;
}
/** As 20 categorias embutidas. Fixture de migração; o catálogo em uso é dado. */
export declare const CATEGORIES: Category[];
export declare function listCategories(catalog: Category[]): Category[];
export declare function addCategory(catalog: Category[], input: {
    value: string;
    flow: CategoryFlow[];
    label?: string;
}): Category[];
export declare function renameCategory(catalog: Category[], from: string, to: string, label?: string): {
    catalog: Category[];
    rename: {
        from: string;
        to: string;
    };
};
export declare function removeCategory(catalog: Category[], value: string, usage: {
    transactions: number;
    recurrings: number;
    forecasts: number;
    budgets: number;
}): Category[];
export declare function categoriesByFlow(flow: CategoryFlow, catalog?: Category[]): Category[];
/**
 * Confere uma categoria vinda de fora (JSON importado, cliente) contra o
 * catálogo recebido. Sem catálogo, vale a fixture das 20 embutidas.
 */
export declare function assertKnownCategory(value: string, catalog?: Category[]): string;
export declare function isDebt(category: string | undefined, catalog?: Category[]): boolean;
