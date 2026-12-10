import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expectEqual } from '../__fixtures__/expect';
import { rolloverBalance, type RolloverBalance, type RolloverMode } from './balance';
import { sweepAmount } from './sweep';

/**
 * As fixtures do rollover são sintéticas: não existe comando de CLI para rollover,
 * então os números vêm do corpo da issue #43 e da RFC-009. Cada arquivo traz a
 * tabela mês a mês escrita à mão; o teste compara o SDK com a tabela, nunca com
 * o próprio código.
 */
const FIXTURES = join(import.meta.dir, '..', '__fixtures__', 'rollover');

interface MonthRow {
	month: string;
	spent: number;
	committed: number;
}

interface MonthBalance extends RolloverBalance {
	month: string;
}

interface RolloverCase {
	scenario: string;
	mode: RolloverMode;
	baseCeiling: number;
	cap?: number;
	startMonth: string;
	asOfMonth: string;
	history: MonthRow[];
	/** O oráculo escrito a partir da issue, mês a mês; não sai do código. */
	months: MonthBalance[];
}

interface SweepCase {
	carryOut: number;
	baseCeiling: number;
	sweep: number;
}

const cases: Array<{ file: string; scenario: RolloverCase }> = readdirSync(FIXTURES)
	.filter((file) => file.endsWith('.json') && file !== 'sweep.json')
	.sort()
	.map((file) => ({
		file,
		scenario: JSON.parse(readFileSync(join(FIXTURES, file), 'utf8')) as RolloverCase
	}));

const sweeps = JSON.parse(
	readFileSync(join(FIXTURES, 'sweep.json'), 'utf8')
) as SweepCase[];

/** Cada linha da tabela vira uma consulta com `asOfMonth` naquele mês. */
function balanceAt(scenario: RolloverCase, asOfMonth: string): RolloverBalance {
	return rolloverBalance({
		mode: scenario.mode,
		baseCeiling: scenario.baseCeiling,
		cap: scenario.cap,
		startMonth: scenario.startMonth,
		asOfMonth,
		history: scenario.history
	});
}

describe('o rollover reproduz a tabela da issue', () => {
	test('as fixtures cobrem os três modos, os dois caps e o start no futuro', () => {
		const scenarios = cases.map(({ scenario }) => scenario.scenario);
		for (const required of [
			'none-default-cap',
			'surplus-default-cap',
			'full-default-cap',
			'surplus-cap-5000',
			'full-cap-5000',
			'start-in-future',
			'missing-month-in-history'
		]) {
			expect(scenarios).toContain(required);
		}
		expect(sweeps.length).toBeGreaterThanOrEqual(3);
	});

	for (const { file, scenario } of cases) {
		test(`${file}: cada mês bate com o oráculo`, () => {
			const differences: string[] = [];
			for (const row of scenario.months) {
				const actual = { month: row.month, ...balanceAt(scenario, row.month) };
				try {
					expectEqual(actual, row, `${scenario.scenario} ${row.month}`);
				} catch (failure) {
					differences.push((failure as Error).message);
				}
			}
			expect(differences).toEqual([]);
		});
	}

	test('o mês consultado é o último da tabela de cada fixture', () => {
		for (const { scenario } of cases) {
			const last = scenario.months[scenario.months.length - 1];
			expectEqual(
				balanceAt(scenario, scenario.asOfMonth),
				{ carryIn: last.carryIn, available: last.available, carryOut: last.carryOut },
				`${scenario.scenario} ${scenario.asOfMonth}`
			);
		}
	});

	test('o cap morde o carry que entra, não o acumulado', () => {
		const surplus = cases.find(({ scenario }) => scenario.scenario === 'surplus-cap-5000')?.scenario;
		expect(surplus).toBeDefined();
		if (surplus === undefined) return;
		// Outubro fecha com 10000 de sobra, mas novembro abre com 5000: é o
		// limite no carry, não no saldo.
		expect(balanceAt(surplus, '2026-10').carryOut).toBe(10000);
		expect(balanceAt(surplus, '2026-11').carryIn).toBe(5000);
		expect(balanceAt(surplus, '2026-12').carryIn).toBe(0);
	});

	test('a fixture de cap cheio limita o carry mês a mês', () => {
		const full = cases.find(({ scenario }) => scenario.scenario === 'full-cap-5000')?.scenario;
		expect(full).toBeDefined();
		if (full === undefined) return;
		expect(full.months.map((row) => row.carryIn)).toEqual([0, 5000, 5000]);
		expect(full.months.map((row) => row.carryOut)).toEqual([20000, 25000, 25000]);
	});

	test('startMonth no futuro zera o carry em todos os meses', () => {
		for (const mode of ['none', 'surplus', 'full'] as const) {
			const balance = rolloverBalance({
				mode,
				baseCeiling: 60000,
				startMonth: '2027-01',
				asOfMonth: '2026-12',
				history: [
					{ month: '2026-10', spent: 50000, committed: 0 },
					{ month: '2026-11', spent: 72000, committed: 0 },
					{ month: '2026-12', spent: 40000, committed: 0 }
				]
			});
			expect(balance.carryIn).toBe(0);
		}
	});

	test('a varredura leva só o que passa do teto', () => {
		for (const row of sweeps) {
			expect(sweepAmount(row.carryOut, row.baseCeiling)).toBe(row.sweep);
		}
	});
});
