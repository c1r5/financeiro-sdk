/**
 * Catálogo fechado dos erros de domínio do SDK. Cada código só entra aqui com
 * um ponto real que o lança; o teste de cobertura varre `src` para garantir isso.
 * A lista em tempo de execução é a mesma tupla do tipo, para os testes a percorrerem.
 */
export declare const DOMAIN_ERROR_CODES: readonly ["installment_ids_missing", "invalid_amount", "settings_sum_invalid", "unknown_category", "invalid_category", "category_in_use", "invalid_civil_date", "recurring_has_payments"];
export type DomainErrorCode = (typeof DOMAIN_ERROR_CODES)[number];
export declare class DomainError extends Error {
    readonly code: DomainErrorCode;
    constructor(code: DomainErrorCode);
}
