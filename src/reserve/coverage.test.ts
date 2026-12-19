import { describe, expect, test } from 'bun:test';
import { expectEqual } from '../__fixtures__/expect';
import { coverageTable, noBasisInput } from '../__fixtures__/reserve/scenarios';
import { DomainError } from '../ledger/domain/error';
import { coverage, reserveCoverage } from './coverage';

function captureDomainError(run: () => unknown): DomainError {
	try {
		run();
	} catch (error) {
		if (!(error instanceof DomainError)) throw new Error(`não é DomainError: ${String(error)}`);
		return error;
	}
	throw new Error('esperava um DomainError');
}

describe('a cobertura em meses', () => {
	test('a tabela da issue, linha a linha', () => {
		const differences: string[] = [];
		for (const row of coverageTable) {
			try {
				expectEqual(coverage(row.input), row.expected, row.label);
			} catch (failure) {
				differences.push((failure as Error).message);
			}
		}
		expect(differences).toEqual([]);
	});

	test('sem base essencial os números são nulos e o status é `unknown`', () => {
		expect(coverage(noBasisInput)).toEqual({
			months: null,
			percentOfTarget: null,
			gap: null,
			status: 'unknown'
		});
	});

	test('reserva negativa não cobre mês nenhum', () => {
		// O sinal é preservado: meses negativos e gap maior que a meta.
		expect(coverage({ reserveBalance: -50000, essentialMonthly: 240000, targetMonths: 3 })).toEqual({
			months: -0.20833333333333334,
			percentOfTarget: -7,
			gap: 770000,
			status: 'insufficient'
		});
	});

	test('a meta é comparada com a razão exata, sem arredondar antes', () => {
		// 719999/240000 = 2,9999958 meses, que arredondaria para 3 mas não alcança a meta.
		const status = coverage({ reserveBalance: 719999, essentialMonthly: 240000, targetMonths: 3 });
		expect(status.months).toBeLessThan(3);
		expect(status.percentOfTarget).toBe(100);
		expect(status.status).toBe('below');
		expect(status.gap).toBe(1);
	});

	test('RFC-012 produz meta, aporte requerido e prazo a partir da cobertura', () => {
		const result = reserveCoverage({
			reserveBalance: 900000,
			essentialMonthly: 300000,
			target: { targetMonths: 6, monthlyContribution: 50000, targetDate: '2027-12-31' },
			asOf: '2026-12-05',
			requestedCycles: 3,
			usedCycles: 3
		});
		expect(result).toMatchObject({
			coverageBps: 300,
			targetMonths: 6,
			targetAmount: 1800000,
			gap: 900000,
			monthlyContribution: 50000,
			monthsToTarget: 18,
			targetDate: '2027-12-31',
			requiredMonthly: 75000,
			status: 'insufficient',
			warnings: []
		});
	});

	test('reserva acima da meta informa cobertura atingida e aporte zero', () => {
		const result = reserveCoverage({
			reserveBalance: 2100000,
			essentialMonthly: 300000,
			target: { targetMonths: 6 },
			asOf: '2026-12-05',
			requestedCycles: 3,
			usedCycles: 3
		});
		expect(result).toMatchObject({
			coverageBps: 700,
			percentOfTarget: 117,
			targetAmount: 1800000,
			gap: 0,
			monthlyContribution: 0,
			monthsToTarget: 0,
			requiredMonthly: null,
			status: 'met'
		});
	});

	test('prazo passado requer o gap inteiro no mês e custo desconhecido avisa', () => {
		const overdue = reserveCoverage({
			reserveBalance: 100000,
			essentialMonthly: 300000,
			target: { targetMonths: 6, targetDate: '2026-11-30' },
			asOf: '2026-12-05',
			requestedCycles: 3,
			usedCycles: 3
		});
		expect(overdue.requiredMonthly).toBe(1700000);
		expect(overdue.warnings).toContain('target_passed');
		const unknown = reserveCoverage({
			reserveBalance: 0,
			essentialMonthly: 0,
			target: { targetMonths: 6 },
			asOf: '2026-12-05',
			requestedCycles: 3,
			usedCycles: 0
		});
		expect(unknown).toMatchObject({ coverageBps: null, gap: null, status: 'unknown' });
		expect(unknown.warnings).toContain('no_basis');
	});

	test('meta zero lança `invalid_amount`', () => {
		const error = captureDomainError(() =>
			coverage({ reserveBalance: 720000, essentialMonthly: 240000, targetMonths: 0 })
		);
		expect(error.code).toBe('invalid_amount');
	});

	test('meta negativa também lança `invalid_amount`', () => {
		const error = captureDomainError(() =>
			coverage({ reserveBalance: 720000, essentialMonthly: 240000, targetMonths: -1 })
		);
		expect(error.code).toBe('invalid_amount');
	});
});
