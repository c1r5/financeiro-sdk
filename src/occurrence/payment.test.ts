import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { DomainError } from '../ledger/domain/error';
import { paidAmount, validPaidOn } from './payment';

const SRC_DIR = join(import.meta.dir, '..');

function sources(dir: string): string[] {
	const found: string[] = [];
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) found.push(...sources(path));
		else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts')) found.push(path);
	}
	return found.sort();
}

/** Código do `DomainError` lançado; falha quando nada é lançado. */
function codeOf(run: () => unknown): string {
	try {
		run();
	} catch (error) {
		return (error as DomainError).code;
	}
	throw new Error('esperava um DomainError');
}

describe('a data real do pagamento', () => {
	test('aceita o próprio dia e o passado dentro da vigência', () => {
		expect(validPaidOn('2026-03-10', '2026-03-10', '2026-01-01')).toBe('2026-03-10');
		expect(validPaidOn('2026-02-01', '2026-03-10', '2026-01-01')).toBe('2026-02-01');
	});

	test('aceita depois do fim da vigência, porque atraso existe', () => {
		expect(validPaidOn('2027-05-02', '2027-05-02', '2026-01-01')).toBe('2027-05-02');
	});

	test('recusa data que não existe no calendário', () => {
		expect(codeOf(() => validPaidOn('2026-02-30', '2026-03-10', '2026-01-01'))).toBe(
			'invalid_civil_date'
		);
		expect(codeOf(() => validPaidOn('10/03/2026', '2026-03-10', '2026-01-01'))).toBe(
			'invalid_civil_date'
		);
	});

	test('recusa data futura em relação a today', () => {
		expect(codeOf(() => validPaidOn('2026-03-11', '2026-03-10', '2026-01-01'))).toBe(
			'invalid_civil_date'
		);
	});

	test('recusa data anterior ao começo da vigência', () => {
		expect(codeOf(() => validPaidOn('2025-12-31', '2026-03-10', '2026-01-01'))).toBe(
			'invalid_civil_date'
		);
	});

	test('recusa today que não é data civil válida', () => {
		expect(codeOf(() => validPaidOn('2026-03-10', '2026-13-01', '2026-01-01'))).toBe(
			'invalid_civil_date'
		);
	});

	test('o valor pago é magnitude, como o esperado', () => {
		expect(paidAmount(-152000)).toBe(152000);
		expect(paidAmount(152000)).toBe(152000);
		expect(codeOf(() => paidAmount(Number.NaN))).toBe('invalid_amount');
	});
});

test('só quem grava o pagamento real lê os mapas de valor pago', () => {
	const writers = new Set([join('recurring', 'recurring.ts'), join('forecast', 'forecast.ts')]);

	const readers = sources(SRC_DIR)
		.map((path) => relative(SRC_DIR, path))
		.filter((file) => {
			if (writers.has(file)) return false;
			return /paidAmountBy(Month|Day)/.test(readFileSync(join(SRC_DIR, file), 'utf8'));
		});

	expect(readers).toEqual([]);
});
