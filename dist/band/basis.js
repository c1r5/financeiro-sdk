import { CATEGORIES, isDebt } from '../categories/catalog';
/**
 * Categorias que a faixa geral aceita: saída por consumo. Poupança e
 * investimento saem por destino, dívida, impostos e transferência têm leitura
 * própria, e cartão é medido pela fatura.
 */
export const BAND_CATEGORIES = new Set(CATEGORIES.filter((category) => category.flow.includes('expense') &&
    !isDebt(category.value) &&
    category.value !== 'savings' &&
    category.value !== 'investment').map((category) => category.value));
export function isBandCategory(category) {
    return BAND_CATEGORIES.has(category);
}
//# sourceMappingURL=basis.js.map