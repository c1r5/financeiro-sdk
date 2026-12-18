/**
 * Catálogo fechado dos erros de domínio do SDK. Cada código só entra aqui com
 * um ponto real que o lança; o teste de cobertura varre `src` para garantir isso.
 * A lista em tempo de execução é a mesma tupla do tipo, para os testes a percorrerem.
 */
export const DOMAIN_ERROR_CODES = [
	'installment_ids_missing',
	'invalid_amount',
	'settings_sum_invalid',
	'unknown_category',
	'invalid_category',
	'category_in_use',
	'invalid_civil_date',
	'recurring_has_payments'
] as const;

export type DomainErrorCode = (typeof DOMAIN_ERROR_CODES)[number];

export class DomainError extends Error {
	readonly code: DomainErrorCode;

	constructor(code: DomainErrorCode) {
		super(code);
		this.name = 'DomainError';
		this.code = code;
	}
}
