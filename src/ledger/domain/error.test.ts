import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { createCard, registerInstallmentPurchase } from '../../card/card';
import { validateSettings } from '../../settings/settings';
import { DomainError } from './error';
import type { DomainErrorCode } from './error';
import { DOMAIN_ERROR_CODES } from './error';
import { CivilDate } from './civil-date';
import { Money } from './money';
import { addCategory, CATEGORIES, removeCategory } from '../../categories/catalog';
import { recordEntry, type NewEntry } from './record-entry';
import type { TransactionCategory } from './transaction';

const SRC_DIR = join(import.meta.dir, '..', '..');

/** Varre `src` inteiro, incluindo testes e fixtures, para achar os produtores. */
function allSources(dir: string): string[] {
	const found: string[] = [];
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) found.push(...allSources(path));
		else if (entry.name.endsWith('.ts')) found.push(path);
	}
	return found.sort();
}

/** Produtores em código de produção: fora de `.test.ts` e de `__fixtures__`. */
function productionSources(): string[] {
	return allSources(SRC_DIR).filter((path) => {
		const file = relative(SRC_DIR, path);
		return !file.endsWith('.test.ts') && !file.startsWith(`__fixtures__${sep}`);
	});
}

function producersOf(code: DomainErrorCode): string[] {
	const pattern = new RegExp(`new DomainError\\(\\s*['"\`]${code}['"\`]`);
	return productionSources()
		.filter((path) => pattern.test(readFileSync(path, 'utf8')))
		.map((path) => relative(SRC_DIR, path));
}

function capture(run: () => unknown): unknown {
	try {
		run();
	} catch (error) {
		return error;
	}
	throw new Error('esperava um DomainError');
}

function captured(run: () => unknown): DomainError {
	const error = capture(run);
	if (!(error instanceof DomainError)) throw new Error(`não é DomainError: ${String(error)}`);
	return error;
}

const card = createCard({
	id: 'c1',
	createdAt: '2026-03-01T12:00:00.000Z',
	name: 'Nubank',
	limit: 500000,
	closingDay: 20,
	dueDay: 10,
	color: '#3B82F6'
});

const entry: NewEntry = {
	id: 'e1',
	createdAt: '2026-03-01T12:00:00.000Z',
	date: '2026-03-05',
	description: 'Mercado',
	type: 'expense',
	amount: 100,
	category: 'groceries',
	accountId: 'cc'
};

describe('o catálogo de erros de domínio tem produtor para cada código', () => {
	for (const code of DOMAIN_ERROR_CODES) {
		test(`\`${code}\` é lançado em código de produção`, () => {
			const producers = producersOf(code);
			expect(producers.length).toBeGreaterThan(0);
		});
	}

	test('nenhum código do catálogo fica órfão', () => {
		const orphan = DOMAIN_ERROR_CODES.filter((code) => producersOf(code).length === 0);
		expect(orphan).toEqual([]);
	});
});

describe('cada código é produzido pela função pública que o lança', () => {
	test('invalid_amount sai de Money.from com valor não finito', () => {
		const error = captured(() => Money.from(Number.NaN));
		expect(error.code).toBe('invalid_amount');
		expect(error.message).toBe('invalid_amount');
		expect(error.name).toBe('DomainError');
	});

	test('invalid_civil_date sai de CivilDate.from com data inexistente', () => {
		const error = captured(() => CivilDate.from('2026-02-30'));
		expect(error.code).toBe('invalid_civil_date');
	});

	test('settings_sum_invalid sai de validateSettings com soma diferente de 100', () => {
		const error = captured(() =>
			validateSettings({
				currency: 'BRL',
				split: { general: 70, debts: 20, reserve: 20 },
				safetyMargin: 0,
				installments: 'block'
			})
		);
		expect(error.code).toBe('settings_sum_invalid');
	});

	test('installment_ids_missing sai de compra parcelada com ids a menos', () => {
		const error = captured(() =>
			registerInstallmentPurchase({
				groupId: 'g1',
				ids: ['p1'],
				createdAt: '2026-03-01T12:00:00.000Z',
				card,
				date: '2026-03-05',
				description: 'Notebook',
				totalAmount: 100,
				totalInstallments: 3,
				category: 'leisure'
			})
		);
		expect(error.code).toBe('installment_ids_missing');
	});

	test('unknown_category sai de recordEntry com categoria fora do catálogo', () => {
		const error = captured(() =>
			recordEntry({ ...entry, category: 'cripto' as TransactionCategory })
		);
		expect(error.code).toBe('unknown_category');
	});

	test('invalid_category sai de addCategory com nome reservado', () => {
		const error = captured(() => addCategory(CATEGORIES, { value: 'salary', flow: ['income'] }));
		expect(error.code).toBe('invalid_category');
	});

	test('category_in_use sai de removeCategory com categoria embutida', () => {
		const error = captured(() =>
			removeCategory(CATEGORIES, 'food', { transactions: 0, recurrings: 0, forecasts: 0, budgets: 0 })
		);
		expect(error.code).toBe('category_in_use');
	});
});

test('recordEntry aceita todas as categorias do catálogo', () => {
	for (const category of ['salary', 'food', 'debt', 'transfer', 'credit-card'] as TransactionCategory[]) {
		expect(recordEntry({ ...entry, category }).category).toBe(category);
	}
});
