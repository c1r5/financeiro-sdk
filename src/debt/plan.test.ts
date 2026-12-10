import { expect, test } from 'bun:test';
import { DomainError } from '../ledger/domain/error';
import { simulatePayoff, type PlannedDebt } from './plan';

const debt = (overrides: Partial<PlannedDebt> & { id: string }): PlannedDebt => ({
	name: overrides.id,
	balance: 10000,
	monthlyRateBps: 0,
	minimumPayment: 5000,
	...overrides
});

test('a lista vazia devolve o plano vazio sem passar por mês nenhum', () => {
	expect(simulatePayoff({ debts: [], monthlySurplus: 5000, strategy: 'avalanche' })).toEqual({
		order: [],
		totalInterest: 0,
		payoffMonth: 0,
		months: []
	});
});

test('o extra negativo é valor inválido', () => {
	const run = (): unknown => simulatePayoff({ debts: [debt({ id: 'd1' })], monthlySurplus: -1, strategy: 'snowball' });
	expect(run).toThrow(DomainError);
	try {
		run();
	} catch (error) {
		expect((error as DomainError).code).toBe('invalid_amount');
	}
});

test('o extra zero ainda paga os mínimos e fecha a dívida sem juros', () => {
	const plan = simulatePayoff({
		debts: [debt({ id: 'd1', balance: 10000 })],
		monthlySurplus: 0,
		strategy: 'avalanche'
	});
	expect(plan.payoffMonth).toBe(2);
	expect(plan.totalInterest).toBe(0);
	expect(plan.months.map((month) => month.paid)).toEqual([{ d1: 5000 }, { d1: 5000 }]);
});

test('avalanche desempata a taxa pelo maior saldo e depois pelo id', () => {
	const plan = simulatePayoff({
		debts: [
			debt({ id: 'd2', balance: 20000, monthlyRateBps: 300 }),
			debt({ id: 'd1', balance: 30000, monthlyRateBps: 300 }),
			debt({ id: 'd0', balance: 30000, monthlyRateBps: 300 })
		],
		monthlySurplus: 0,
		strategy: 'avalanche'
	});
	expect(plan.order).toEqual(['d0', 'd1', 'd2']);
});

test('snowball desempata o saldo pela maior taxa e depois pelo id', () => {
	const plan = simulatePayoff({
		debts: [
			debt({ id: 'd2', balance: 10000, monthlyRateBps: 100 }),
			debt({ id: 'd1', balance: 10000, monthlyRateBps: 500 }),
			debt({ id: 'd3', balance: 20000, monthlyRateBps: 900 })
		],
		monthlySurplus: 0,
		strategy: 'snowball'
	});
	expect(plan.order).toEqual(['d1', 'd2', 'd3']);
});

test('a dívida que a sobra não alcança não fecha e o plano para no teto', () => {
	// Juros de 100 e mínimo de 100 a cada mês: o saldo nunca sai do lugar, mas
	// há pagamento, então o laço não é reparável pelo corte de mês parado.
	const plan = simulatePayoff({
		debts: [debt({ id: 'd1', balance: 10000, monthlyRateBps: 100, minimumPayment: 100 })],
		monthlySurplus: 0,
		strategy: 'avalanche',
		maxMonths: 12
	});
	expect(plan.payoffMonth).toBeNull();
	expect(plan.months.length).toBe(12);
	expect(plan.months.at(-1)?.balances).toEqual({ d1: 10000 });
});

test('o mês sem pagamento e sem dívida zerada encerra o plano na hora', () => {
	const plan = simulatePayoff({
		debts: [debt({ id: 'd1', balance: 20000, monthlyRateBps: 1000, minimumPayment: 0 })],
		monthlySurplus: 0,
		strategy: 'avalanche',
		maxMonths: 12
	});
	expect(plan.payoffMonth).toBeNull();
	expect(plan.months.length).toBe(1);
});
