import { describe, expect, test } from 'bun:test';
import type { Cycle } from '../cycle/resolve';
import { limitWarnings, type LimitWarningInput } from './warnings';

const CYCLE: Pick<Cycle, 'start' | 'end' | 'daysRemaining'> = {
	start: '2026-12-04',
	end: '2027-01-03',
	daysRemaining: 31
};

function input(overrides: Partial<LimitWarningInput> = {}): LimitWarningInput {
	return {
		income: 1_000_000,
		remaining: 275_000,
		debtsExcess: 0,
		reserveExcess: 0,
		cycle: CYCLE,
		asOf: '2026-12-04',
		missingPayment: false,
		noNextIncome: false,
		...overrides
	};
}

describe('os avisos do limite', () => {
	test('a fixture da RFC-018 avisa só os dois excessos', () => {
		expect(
			limitWarnings(input({ debtsExcess: 120_000, reserveExcess: 13_000 }))
		).toEqual(['debt_excess', 'reserve_excess']);
	});

	test('sem aviso o ciclo está saudável', () => {
		expect(limitWarnings(input())).toEqual([]);
	});

	test('a ordem segue a do contrato do CLI', () => {
		expect(
			limitWarnings(
				input({
					income: 0,
					remaining: -1,
					cycle: { start: '2026-12-20', end: '2026-12-31', daysRemaining: 0 },
					asOf: '2026-12-10',
					missingPayment: true,
					noNextIncome: true,
					debtsExcess: 10,
					reserveExcess: 20
				})
			)
		).toEqual([
			'no_income',
			'negative_remaining',
			'cycle_not_started',
			'cycle_ended',
			'missing_payment',
			'no_next_income'
		]);
	});

	test('`net_negative` só aparece quando o excesso derruba a sobra', () => {
		expect(limitWarnings(input({ remaining: 10_000, debtsExcess: 20_000 }))).toEqual([
			'debt_excess',
			'net_negative'
		]);
		// Excesso que cabe na sobra não vira dívida do dia.
		expect(limitWarnings(input({ remaining: 100_000, debtsExcess: 20_000 }))).toEqual([
			'debt_excess'
		]);
	});

	test('sem excesso não existe `net_negative`, só `negative_remaining`', () => {
		expect(limitWarnings(input({ remaining: -5_000 }))).toEqual(['negative_remaining']);
	});

	test('sem renda o balde zerado não vira aviso de excesso', () => {
		// O CLI 0.4.3 devolve `excess: 0` quando a renda é zero; a guarda mora
		// aqui, não em `excess`, que continua sendo aritmética pura.
		expect(
			limitWarnings(input({ income: 0, remaining: -80_000, debtsExcess: 0, reserveExcess: 0 }))
		).toEqual(['no_income', 'negative_remaining']);
	});

	test('o ciclo que não começou conta os dias a partir da abertura', () => {
		expect(
			limitWarnings(input({ asOf: '2026-12-01', cycle: { ...CYCLE, daysRemaining: 31 } }))
		).toEqual(['cycle_not_started']);
	});
});
