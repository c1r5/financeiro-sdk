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
		months: [],
		debts: [],
		baseline: { months: 0, payoffMonth: 0, totalInterest: 0 },
		notRepayable: [],
		schedule: []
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

test('a dívida de mínimo zero amortiza com a sobra até o fim', () => {
	// O orçamento vem inteiro do extra: o mês paga, então o guard não pode cortar.
	const plan = simulatePayoff({
		debts: [debt({ id: 'x', balance: 100000, monthlyRateBps: 0, minimumPayment: 0 })],
		monthlySurplus: 1000,
		strategy: 'avalanche'
	});
	expect(plan.payoffMonth).toBe(100);
	expect(plan.months.length).toBe(100);
	expect(plan.totalInterest).toBe(0);
	expect(plan.months[0]?.paid).toEqual({ x: 1000 });
	expect(plan.months.at(-1)?.balances).toEqual({ x: 0 });
});

test('mínimo zero sem sobra é o caso parado: um mês e desfecho nulo', () => {
	const plan = simulatePayoff({
		debts: [debt({ id: 'x', balance: 100000, monthlyRateBps: 0, minimumPayment: 0 })],
		monthlySurplus: 0,
		strategy: 'avalanche'
	});
	expect(plan.payoffMonth).toBeNull();
	expect(plan.months.length).toBe(1);
	expect(plan.months[0]?.paid).toEqual({});
});

test('a dívida de mínimo zero ao lado de uma com mínimo paga a sobra sem cortar o laço', () => {
	// Mês 1 paga o mínimo de `comum` e o resto vai para `livre`; no mês 2 só
	// `livre` está aberta, o mínimo pago é zero, e o guard não pode disparar.
	const plan = simulatePayoff({
		debts: [
			debt({ id: 'comum', balance: 5000, monthlyRateBps: 0, minimumPayment: 5000 }),
			debt({ id: 'livre', balance: 10000, monthlyRateBps: 0, minimumPayment: 0 })
		],
		monthlySurplus: 1000,
		strategy: 'avalanche'
	});
	expect(plan.order).toEqual(['livre', 'comum']);
	expect(plan.payoffMonth).toBe(3);
	expect(plan.months.length).toBe(3);
	expect(plan.totalInterest).toBe(0);
	expect(plan.months.map((month) => month.paid)).toEqual([
		{ comum: 5000, livre: 1000 },
		{ livre: 6000 },
		{ livre: 3000 }
	]);
	expect(plan.months.map((month) => month.balances.livre)).toEqual([9000, 3000, 0]);
});

test('simula baseline de mínimos sem reaplicar o mínimo liberado e constrói schedule', () => {
	const plan = simulatePayoff({
		debts: [
			debt({ id: 'small', balance: 1000, monthlyRateBps: 0, minimumPayment: 1000 }),
			debt({ id: 'large', balance: 10000, monthlyRateBps: 0, minimumPayment: 1000 })
		],
		monthlySurplus: 1000,
		strategy: 'avalanche',
		maxMonths: 5
	});
	expect(plan.baseline).toEqual({ months: 10, payoffMonth: 10, totalInterest: 0 });
	expect(plan.debts).toEqual([
		{ id: 'small', interestPaid: 0, payoffMonth: 1 },
		{ id: 'large', interestPaid: 0, payoffMonth: 4 }
	]);
	expect(plan.schedule).toEqual([
		{ month: 1, payments: { small: 1000, large: 2000 }, balances: { small: 0, large: 8000 } },
		{ month: 2, payments: { large: 3000 }, balances: { small: 0, large: 5000 } },
		{ month: 3, payments: { large: 3000 }, balances: { small: 0, large: 2000 } },
		{ month: 4, payments: { large: 2000 }, balances: { small: 0, large: 0 } }
	]);
});

test('simulação identifica dívidas não reparáveis individualmente', () => {
	const plan = simulatePayoff({
		debts: [
			debt({ id: 'stalled', balance: 10000, monthlyRateBps: 1000, minimumPayment: 100 })
		],
		monthlySurplus: 0,
		strategy: 'avalanche',
		maxMonths: 4
	});
		expect(plan.debts).toEqual([
			{ id: 'stalled', interestPaid: 4576, payoffMonth: null }
		]);
		expect(plan.notRepayable).toEqual(['stalled']);
});
