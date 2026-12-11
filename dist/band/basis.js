import { CATEGORIES, isDebt } from '../categories/catalog';
/**
 * Categorias que a faixa geral aceita: saída por consumo. Poupança e
 * investimento saem por destino, dívida, impostos e transferência têm leitura
 * própria, e cartão é medido pela fatura.
 */
export function bandCategories(catalog = CATEGORIES) {
    return new Set(catalog
        .filter((category) => category.flow.includes('expense') &&
        !isDebt(category.value, catalog) &&
        category.value !== 'savings' &&
        category.value !== 'investment')
        .map((category) => category.value));
}
export const BAND_CATEGORIES = bandCategories();
export function isBandCategory(category, catalog = CATEGORIES) {
    return bandCategories(catalog).has(category);
}
//# sourceMappingURL=basis.js.map