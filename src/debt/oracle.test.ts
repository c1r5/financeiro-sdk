import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expectEqual } from '../__fixtures__/expect';
import { simulatePayoff, type PayoffMonth, type PayoffStrategy, type PlannedDebt } from './plan';

interface StrategyRow {
	order: string[];
	totalInterest: number;
	payoffMonth: number | null;
	months: PayoffMonth[];
}

interface ExtendedPlan {
	debts: Array<{ id: string; interestPaid: number; payoffMonth: number | null }>;
	baseline: { months: number; payoffMonth: number | null; totalInterest: number };
	notRepayable: string[];
	schedule: Array<{ month: string; payments: Record<string, number>; balances: Record<string, number> }>;
}

interface Fixture {
	rfc: string;
	source: string;
	debts: PlannedDebt[];
	monthlySurplus: number;
	maxMonths: number;
	strategies: Record<PayoffStrategy, StrategyRow>;
}

const FIXTURE = join(import.meta.dir, '..', '__fixtures__', 'debt', 'rfc-011.json');
const fixture = JSON.parse(readFileSync(FIXTURE, 'utf8')) as Fixture;

function plan(strategy: PayoffStrategy, maxMonths = fixture.maxMonths) {
	return simulatePayoff({
		debts: fixture.debts,
		monthlySurplus: fixture.monthlySurplus,
		strategy,
		maxMonths
	});
}

describe('o plano de dívida reproduz a fixture da RFC-011', () => {
	test('a fixture guarda as duas dívidas e o extra da RFC, em centavos', () => {
		expect(fixture.rfc).toBe('011');
		expect(fixture.debts.map((debt) => debt.id)).toEqual(['dbt_a', 'dbt_b']);
		expect(fixture.monthlySurplus).toBe(5000);
		// O orçamento do mês é a soma dos mínimos mais o extra: 5000 + 5000 + 5000.
		const minimums = fixture.debts.reduce((total, debt) => total + debt.minimumPayment, 0);
		expect(minimums + fixture.monthlySurplus).toBe(15000);
	});

	for (const strategy of ['avalanche', 'snowball'] as const) {
		test(`${strategy}: ordem, juros, meses e a cadeia de saldos batem com a RFC`, () => {
			const expected = fixture.strategies[strategy];
			const actual = plan(strategy);
			const { debts, baseline, notRepayable, schedule } = actual as typeof actual & ExtendedPlan;
			expectEqual(
				{ order: actual.order, totalInterest: actual.totalInterest, payoffMonth: actual.payoffMonth, months: actual.months },
				expected,
				strategy
			);
			expectEqual(schedule, actual.months.map((month) => ({
				month: month.month,
				payments: month.paid,
				balances: month.balances
			})), `${strategy}: schedule`);
			expect(debts.map((debt) => debt.id).sort()).toEqual([...expected.order].sort());
			expect(debts.map((debt) => debt.interestPaid).reduce((sum, interest) => sum + interest, 0)).toBe(expected.totalInterest);
			expect(baseline.payoffMonth).toBe(8);
			expect(baseline.totalInterest).toBe(6575);
			expect(notRepayable).toEqual([]);
			// Quando todas fecham, o mês do desfecho é o último mês simulado.
			expect(actual.payoffMonth).toBe(actual.months.length);
		});
	}

	test('a avalanche economiza exatamente 1051 de juros sobre a bola de neve', () => {
		const avalanche = plan('avalanche');
		const snowball = plan('snowball');
		// O baseline impresso na RFC-011 está aritmeticamente errado; entre as
		// duas estratégias, esta diferença é o único número que o SDK garante.
		expect(snowball.totalInterest - avalanche.totalInterest).toBe(1051);
		expect(avalanche.order).toEqual(['dbt_b', 'dbt_a']);
		expect(snowball.order).toEqual(['dbt_a', 'dbt_b']);
	});

	test('o teto de meses corta a simulação e devolve desfecho nulo', () => {
		const actual = plan('avalanche', 2);
		expect(actual.payoffMonth).toBeNull();
		expect(actual.months.length).toBe(2);
		expect(actual.order).toEqual(['dbt_b', 'dbt_a']);
		// Só os dois primeiros meses de juros entram na conta.
		expect(actual.totalInterest).toBe(2575);
		expect(actual.months.at(-1)?.balances).toEqual({ dbt_a: 10000, dbt_b: 12575 });
	});
});
