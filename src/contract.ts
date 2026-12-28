/**
 * Contrato do SDK. `CONTRACT` é a versão inteira do conjunto de exigências e
 * só muda quando um export some ou um comportamento muda. `REQUIREMENTS` é a
 * lista de comportamentos obrigatórios; cada issue que implementa um deles
 * acrescenta o próprio id.
 */
export const CONTRACT = 14;

export const REQUIREMENTS = [
	'ledger',
	'calendar',
	'errors',
	'cycle',
	'band',
	'budget',
	'rollover',
	'balance-after',
	'card-competence',
	'card-installment',
	'recurring-occurrence',
	'forecast',
	'projection',
	'debt-plan',
	'limit',
	'week',
	'fund',
	'reserve',
	'categories',
	'paid-on',
	'recurring-edit',
	'networth',
	'networth-snapshots',
	'runway',
	'close',
	'document',
	'storage',
	'fund-cli',
	'debt-plan-cli',
	'reserve-cli'
] as const;

export type Requirement = (typeof REQUIREMENTS)[number];

export function conformance(covered: readonly string[]): { ok: boolean; missing: string[] } {
	const seen = new Set(covered);
	const missing = REQUIREMENTS.filter((requirement) => !seen.has(requirement));
	return { ok: missing.length === 0, missing };
}
