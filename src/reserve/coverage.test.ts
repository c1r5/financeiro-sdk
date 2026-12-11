import { describe, expect, test } from 'bun:test';
import { expectEqual } from '../__fixtures__/expect';
import { coverageTable, noBasisInput } from '../__fixtures__/reserve/scenarios';
import { DomainError } from '../ledger/domain/error';
import { coverage } from './coverage';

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
