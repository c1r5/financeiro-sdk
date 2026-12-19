import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expectEqual } from '../__fixtures__/expect';
import { createRecurring, type Recurring } from '../recurring/recurring';
import { fundAccrual, fundSpend, possibleDuplicate, type Fund } from './fund';

const FIXTURES = join(import.meta.dir, '..', '__fixtures__', 'fund');

interface FundRow {
	id: string;
	name: string;
	category: string;
	target: number;
	due: string;
	start: string;
	movements?: Fund['movements'];
}

	interface CaseRow {
	name: string;
	asOf: string;
	movements: Array<{ date: string; amount: number; kind: Fund['movements'][number]['kind'] }>;
	expected: {
		funded: number;
		remaining: number;
		monthsLeft: number;
		monthlySuggestion: number;
	};
}

interface AccrualFixture {
	source: string;
	scenario: string;
	fund: FundRow;
	cases: CaseRow[];
}

interface SpendFixture {
	source: string;
	scenario: string;
	fund: Fund;
	spend: { amount: number; date: string; asOf: string };
	expected: {
		movement: Fund['movements'][number];
		movements: Fund['movements'];
		accrual: CaseRow['expected'];
	};
}

function read<T>(file: string): T {
	return JSON.parse(readFileSync(join(FIXTURES, file), 'utf8')) as T;
}

const files = readdirSync(FIXTURES)
	.filter((file) => file.endsWith('.json'))
	.sort();

const accrualFixtures = files
	.filter((file) => !file.startsWith('spend'))
	.map((file) => ({ file, fixture: read<AccrualFixture>(file) }));

const spendFixtures = files
	.filter((file) => file.startsWith('spend'))
	.map((file) => ({ file, fixture: read<SpendFixture>(file) }));

function accrualOf(fund: FundRow, asOf: string, movements: CaseRow['movements']) {
	return fundAccrual({ target: fund.target, due: fund.due, start: fund.start, movements, asOf });
}

describe('o fundo reproduz a verdade fixa da issue', () => {
	test('as fixtures carregam o IPVA de 180000 com vencimento em 2027-01-10', () => {
		expect(accrualFixtures.length).toBeGreaterThanOrEqual(1);
		for (const { fixture } of accrualFixtures) {
			expect(fixture.fund.target).toBe(180000);
			expect(fixture.fund.due).toBe('2027-01-10');
			expect(fixture.fund.start).toBe('2026-12-05');
			expect(fixture.cases.length).toBeGreaterThanOrEqual(5);
		}
		expect(spendFixtures.length).toBeGreaterThanOrEqual(1);
	});

	for (const { file, fixture } of accrualFixtures) {
		for (const scenario of fixture.cases) {
			test(`${file}: ${scenario.name}`, () => {
				const actual = accrualOf(fixture.fund, scenario.asOf, scenario.movements);
				expectEqual(actual, scenario.expected, `${fixture.scenario}: ${scenario.name}`);
			});
		}
	}

	test('os cinco casos da tabela da issue estão nas fixtures', () => {
		const [fixture] = accrualFixtures.map((entry) => entry.fixture);
		expect(fixture.cases.map((scenario) => scenario.name)).toEqual([
			'sem movimentos no início',
			'aporte de 90000 no início',
			'aporte de 90000 e gasto de 180000 no vencimento',
			'sem movimentos depois do vencimento',
			'aporte do alvo inteiro'
		]);
	});

	for (const { file, fixture } of spendFixtures) {
		test(`${file}: fundSpend anexa o gasto e devolve o movimento`, () => {
			const result = fundSpend(fixture.fund, fixture.spend.amount, fixture.spend.date, '');
			expectEqual(
				{ date: result.movement.date, amount: result.movement.amount, kind: result.movement.kind },
				fixture.expected.movement,
				`${fixture.scenario}: movimento`
			);
			expectEqual(
				result.fund.movements.map(({ date, amount, kind }) => ({ date, amount, kind })),
				fixture.expected.movements,
				`${fixture.scenario}: fundo`
			);
			expect(result.fund).not.toBe(fixture.fund);
			expect(fixture.fund.movements).toHaveLength(fixture.expected.movements.length - 1);
			expectEqual(
				accrualOf(result.fund, fixture.spend.asOf, result.fund.movements),
				fixture.expected.accrual,
				`${fixture.scenario}: provisão`
			);
		});
	}
});

describe('as bordas do fundo', () => {
	const target = 180000;

	test('conta meses civis incluindo os dois extremos', () => {
		const months = (asOf: string, due: string) =>
			fundAccrual({ target, due, start: '2026-12-05', movements: [], asOf }).monthsLeft;
		expect(months('2026-12-05', '2027-01-10')).toBe(2);
		expect(months('2026-12-31', '2027-01-01')).toBe(2);
		expect(months('2026-12-05', '2026-12-31')).toBe(1);
		expect(months('2026-12-05', '2027-04-15')).toBe(5);
	});

	test('vencimento no passado zera os meses e o aporte sugerido', () => {
		const accrual = fundAccrual({
			target,
			due: '2026-12-04',
			start: '2026-12-05',
			movements: [],
			asOf: '2026-12-05'
		});
		expect(accrual.monthsLeft).toBe(0);
		expect(accrual.monthlySuggestion).toBe(0);
	});

	test('movimento depois de asOf fica fora da soma', () => {
		const accrual = fundAccrual({
			target,
			due: '2027-01-10',
			start: '2026-12-05',
			movements: [
				{ date: '2026-12-05', amount: 90000, kind: 'accrue' },
				{ date: '2026-12-20', amount: 90000, kind: 'accrue' }
			],
			asOf: '2026-12-05'
		});
		expect(accrual.funded).toBe(90000);
		expect(accrual.remaining).toBe(90000);
	});

	test('o aporte sugerido arredonda para cima', () => {
		const accrual = fundAccrual({
			target: 100,
			due: '2027-01-10',
			start: '2026-12-05',
			movements: [],
			asOf: '2026-12-05'
		});
		expect(accrual.monthlySuggestion).toBe(50);
		expect(
			fundAccrual({
				target: 101,
				due: '2027-01-10',
				start: '2026-12-05',
				movements: [],
				asOf: '2026-12-05'
			}).monthlySuggestion
		).toBe(51);
	});

	test('a forma sinalizada, sem `kind`, soma o próprio sinal', () => {
		const accrual = fundAccrual({
			target,
			due: '2027-01-10',
			start: '2026-12-05',
			movements: [
				{ date: '2026-12-05', amount: 90000 },
				{ date: '2027-01-10', amount: -180000 }
			],
			asOf: '2027-01-10'
		});
		expect(accrual).toEqual({
			funded: -90000,
			remaining: 270000,
			monthsLeft: 1,
			monthlySuggestion: 270000
		});
	});

	test('gasto de zero lança invalid_amount e não muta o fundo', () => {
		const fund: Fund = {
			id: 'fnd_1',
			name: 'IPVA 2027',
			category: 'taxes',
			target,
			due: '2027-01-10',
			start: '2026-12-05',
			active: true,
			movements: []
		};
		expect(() => fundSpend(fund, 0, '2027-01-10')).toThrow('invalid_amount');
		expect(() => fundSpend(fund, -1, '2027-01-10')).toThrow('invalid_amount');
		expect(fund.movements).toEqual([]);
	});
});

describe('a dica de fundo duplicado', () => {
	function recurring(input: {
		name: string;
		category: Recurring['category'];
		active?: boolean;
	}): Recurring {
		const created = createRecurring({
			id: 'rec_1',
			createdAt: '2026-01-01T12:00:00.000Z',
			name: input.name,
			category: input.category,
			type: 'expense',
			expectedAmount: 15000,
			dueDay: 10,
			startsOn: '2026-01-01',
			accountId: 'acc_1'
		});
		if (input.active === false) created.active = false;
		return created;
	}

	test('reconhece o mesmo nome e categoria, ignorando caixa e espaços', () => {
		const active = [recurring({ name: '  Seguro   do carro ', category: 'taxes' })];
		expect(possibleDuplicate('seguro do carro', 'taxes', active)).toBe(true);
		expect(possibleDuplicate('SEGURO DO CARRO', 'taxes', active)).toBe(true);
	});

	test('recusa nome ou categoria diferentes, e recorrência inativa', () => {
		const active = [recurring({ name: 'Seguro do carro', category: 'taxes' })];
		expect(possibleDuplicate('IPVA 2027', 'taxes', active)).toBe(false);
		expect(possibleDuplicate('Seguro do carro', 'transport', active)).toBe(false);
		const inactive = [recurring({ name: 'Seguro do carro', category: 'taxes', active: false })];
		expect(possibleDuplicate('Seguro do carro', 'taxes', inactive)).toBe(false);
		expect(possibleDuplicate('Seguro do carro', 'taxes', [])).toBe(false);
	});
});
