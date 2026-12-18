import { describe, expect, test } from 'bun:test';
import { advanceMonth } from '../calendar';
import { ROLLOVER_WINDOW_MONTHS } from './balance';
import { rolloverEnvelope, rolloverWindowStart, type RolloverInput } from './balance';
import { orphanRollovers } from './orphan';

const rfcHistory = [
	{ month: '2026-11', spent: 50000, committed: 0 },
	{ month: '2026-12', spent: 42000, committed: 15000 },
	{ month: '2027-01', spent: 72000, committed: 15000 }
];

function input(overrides: Partial<RolloverInput> = {}): RolloverInput {
	return {
		mode: 'surplus',
		baseCeiling: 60000,
		startMonth: '2026-11',
		asOfMonth: '2026-12',
		history: rfcHistory,
		...overrides
	};
}

describe('o envelope RFC-009', () => {
	test('reproduz a tabela de novembro, dezembro e janeiro', () => {
		expect(rolloverEnvelope(input({ asOfMonth: '2026-11' }))).toEqual({
			month: '2026-11',
			base: 60000,
			cap: 60000,
			carryIn: 0,
			available: 60000,
			carryOut: 10000,
			sweepable: 10000,
			warnings: []
		});
		expect(rolloverEnvelope(input())).toEqual({
			month: '2026-12',
			base: 60000,
			cap: 60000,
			carryIn: 10000,
			available: 70000,
			carryOut: 13000,
			sweepable: 13000,
			warnings: []
		});
		expect(rolloverEnvelope(input({ asOfMonth: '2027-01' }))).toEqual({
			month: '2027-01',
			base: 60000,
			cap: 60000,
			carryIn: 13000,
			available: 73000,
			carryOut: 0,
			sweepable: 0,
			warnings: []
		});
	});

	test('o modo full carrega o estouro de janeiro até o piso e avisa quando bate', () => {
		expect(rolloverEnvelope(input({ mode: 'full', asOfMonth: '2027-01' }))).toMatchObject({
			carryIn: 13000,
			available: 73000,
			carryOut: -14000,
			sweepable: 0,
			warnings: []
		});
		const feb = rolloverEnvelope(input({ mode: 'full', asOfMonth: '2027-02' }));
		expect(feb).toMatchObject({ carryIn: -14000, available: 46000, carryOut: 46000 });
		const deep = rolloverEnvelope({
			mode: 'full',
			baseCeiling: 60000,
			startMonth: '2026-11',
			asOfMonth: '2027-02',
			history: [{ month: '2027-01', spent: 200000, committed: 0 }]
		});
		expect(deep).toMatchObject({ carryIn: -60000, available: 0 });
		expect(deep.warnings).toContain('carry_floored');
	});

	test('o cap limita o carryIn positivo e avisa', () => {
		const capped = rolloverEnvelope({
			mode: 'surplus',
			baseCeiling: 60000,
			cap: 50000,
			startMonth: '2026-11',
			asOfMonth: '2026-12',
			history: [
				{ month: '2026-11', spent: 0, committed: 0 },
				{ month: '2026-12', spent: 0, committed: 0 }
			]
		});
		expect(capped).toMatchObject({ carryIn: 50000, available: 110000 });
		expect(capped.warnings).toContain('carry_capped');
	});

	test('o sweep zera o carryIn do ciclo seguinte', () => {
		const swept = rolloverEnvelope(
			input({
				asOfMonth: '2027-01',
				sweeps: [{ month: '2026-12', amount: 13000 }]
			})
		);
		expect(swept).toMatchObject({ carryIn: 0, available: 60000, carryOut: 0, sweepable: 0 });
	});

	test('a janela começa no startMonth quando cabe e trunca em 60 ciclos', () => {
		expect(rolloverWindowStart('2026-11', '2027-01')).toEqual({
			startMonth: '2026-11',
			truncated: false
		});
		expect(rolloverWindowStart('2027-03', '2027-01')).toEqual({
			startMonth: '2027-01',
			truncated: false
		});
		const earliest = advanceMonth('2027-01', -(ROLLOVER_WINDOW_MONTHS - 1));
		expect(rolloverWindowStart('2020-01', '2027-01')).toEqual({
			startMonth: earliest,
			truncated: true
		});
		const truncated = rolloverEnvelope(
			input({ startMonth: '2020-01', asOfMonth: '2026-12', mode: 'none' })
		);
		expect(truncated.warnings).toContain('rollover_window_truncated');
	});

	test('envelope órfão lista categorias fora do catálogo em ordem', () => {
		expect(
			orphanRollovers(
				[{ category: 'old' }, { category: 'groceries' }, { category: 'gone' }],
				['groceries', 'food']
			)
		).toEqual(['gone', 'old']);
	});
});
