import { expect, test } from 'bun:test';
import { CONTRACT, REQUIREMENTS, conformance } from './contract';

test('o contrato declara exigências sem repetição', () => {
	expect(CONTRACT).toBe(14);
	expect([...new Set(REQUIREMENTS)]).toEqual([...REQUIREMENTS]);
	expect([...REQUIREMENTS]).toEqual([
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
	]);
});

test('a conformidade sem cobertura devolve todos os faltantes na ordem do contrato', () => {
	expect(conformance([])).toEqual({ ok: false, missing: [...REQUIREMENTS] });
});

test('a cobertura total devolve conformidade', () => {
	expect(conformance([...REQUIREMENTS])).toEqual({ ok: true, missing: [] });
});

test('a conformidade ignora duplicatas e entradas desconhecidas', () => {
	expect(conformance(['ledger', 'ledger', 'next'])).toEqual({
		ok: false,
		missing: [
			'calendar', 'errors', 'cycle', 'band', 'budget', 'rollover', 'balance-after',
			'card-competence', 'card-installment', 'recurring-occurrence', 'forecast',
			'projection', 'debt-plan', 'limit', 'week', 'fund', 'reserve', 'categories',
			'paid-on', 'recurring-edit', 'networth', 'networth-snapshots', 'runway', 'close', 'document', 'storage',
			'fund-cli', 'debt-plan-cli', 'reserve-cli'
		]
	});
	expect(
		conformance([
			'ledger', 'calendar', 'errors', 'cycle', 'band', 'budget', 'rollover',
			'balance-after', 'card-competence', 'card-installment', 'recurring-occurrence',
			'forecast', 'projection', 'debt-plan', 'limit', 'week', 'fund', 'reserve',
			'categories', 'paid-on', 'recurring-edit', 'networth', 'networth-snapshots', 'runway', 'close',
			'document', 'storage', 'fund-cli', 'debt-plan-cli', 'reserve-cli', 'next'
		])
	).toEqual({ ok: true, missing: [] });
});
