import { DomainError } from '../ledger/domain/error';

/** Dívida planejada, em centavos, com a taxa mensal em pontos-base. */
export interface PlannedDebt {
	id: string;
	name: string;
	balance: number;
	monthlyRateBps: number;
	minimumPayment: number;
}

export type PayoffStrategy = 'avalanche' | 'snowball';

/** Saldos e pagamentos de um mês, já depois dos juros e dos pagamentos. */
export interface PayoffMonth {
	month: number;
	balances: Record<string, number>;
	interest: number;
	paid: Record<string, number>;
}

export interface PayoffPlan {
	/** Prioridade do mês 1, calculada com os saldos iniciais. */
	order: string[];
	totalInterest: number;
	payoffMonth: number | null;
	months: PayoffMonth[];
}

/** Teto de meses da simulação, o mesmo horizonte que o ciclo usa para a renda. */
const DEFAULT_MAX_MONTHS = 600;

/**
 * Simula a quitação mês a mês. `monthlySurplus` é o valor extra acima da soma
 * dos mínimos, como `--extra` na RFC-011: o orçamento do mês é
 * `soma(minimumPayment) + monthlySurplus`, e não o orçamento total.
 *
 * Cada mês cobra juros inteiros (`Math.floor`), paga o mínimo de cada dívida
 * aberta e joga a sobra na primeira da ordem até acabar. A ordem é recalculada
 * no início de cada mês, com os saldos já corrigidos pelos juros; a devolvida
 * em `order` é a do mês 1, com os saldos iniciais.
 *
 * A sobra não transborda para o mês seguinte: quando todas as dívidas fecham,
 * o que resta do orçamento fica parado. Dívida que não fecha dentro de
 * `maxMonths` (padrão 600) devolve `payoffMonth: null`; um mês em que nada é
 * pago e nenhuma dívida zera também é `null`, porque o estado se repete.
 */
export function simulatePayoff(input: {
	debts: PlannedDebt[];
	monthlySurplus: number;
	strategy: PayoffStrategy;
	maxMonths?: number;
}): PayoffPlan {
	const { debts, monthlySurplus, strategy } = input;
	if (!Number.isFinite(monthlySurplus) || monthlySurplus < 0) {
		throw new DomainError('invalid_amount');
	}
	if (debts.length === 0) return { order: [], totalInterest: 0, payoffMonth: 0, months: [] };

	const maxMonths = input.maxMonths ?? DEFAULT_MAX_MONTHS;
	const budget = debts.reduce((total, debt) => total + debt.minimumPayment, 0) + monthlySurplus;
	const byId = new Map(debts.map((debt) => [debt.id, debt]));
	const balances = new Map(debts.map((debt) => [debt.id, debt.balance]));
	const months: PayoffMonth[] = [];
	let totalInterest = 0;
	let payoffMonth: number | null = null;

	for (let month = 1; month <= maxMonths; month++) {
		let interest = 0;
		for (const debt of debts) {
			const balance = balances.get(debt.id) ?? 0;
			if (balance <= 0) continue;
			const charged = Math.floor((balance * debt.monthlyRateBps) / 10000);
			interest += charged;
			balances.set(debt.id, balance + charged);
		}

		const open = debts
			.filter((debt) => (balances.get(debt.id) ?? 0) > 0)
			.map((debt) => ({ ...debt, balance: balances.get(debt.id) ?? 0 }));
		const order = priority(open, strategy);

		const paid: Record<string, number> = {};
		const closed = new Set<string>();
		const pay = (id: string, amount: number): number => {
			const balance = balances.get(id) ?? 0;
			const applied = Math.min(amount, balance);
			if (applied <= 0) return 0;
			const rest = balance - applied;
			balances.set(id, rest);
			paid[id] = (paid[id] ?? 0) + applied;
			if (rest === 0) closed.add(id);
			return applied;
		};

		let spent = 0;
		for (const id of order) spent += pay(id, byId.get(id)?.minimumPayment ?? 0);
		let remaining = budget - spent;
		for (const id of order) {
			if (remaining <= 0) break;
			remaining -= pay(id, remaining);
		}

		months.push({
			month,
			balances: Object.fromEntries(
				debts.map((debt) => [debt.id, balances.get(debt.id) ?? 0])
			),
			interest,
			paid
		});
		totalInterest += interest;

		if (debts.every((debt) => (balances.get(debt.id) ?? 0) === 0)) {
			payoffMonth = month;
			break;
		}
		// O guard olha tudo o que foi pago, não só os mínimos: com mínimo zero o
		// orçamento vem inteiro da sobra, e um mês que amortizou não se repete.
		const applied = Object.values(paid).reduce((total, amount) => total + amount, 0);
		// Sem pagamento e sem dívida zerada, o mês seguinte seria idêntico.
		if (applied === 0 && closed.size === 0) break;
	}

	return { order: priority(debts, strategy), totalInterest, payoffMonth, months };
}

function priority(
	debts: Array<Pick<PlannedDebt, 'id' | 'balance' | 'monthlyRateBps'>>,
	strategy: PayoffStrategy
): string[] {
	const compare = strategy === 'avalanche' ? byAvalanche : bySnowball;
	return [...debts].sort(compare).map((debt) => debt.id);
}

/** Maior taxa primeiro; empate pelo maior saldo, depois pelo `id`. */
function byAvalanche(
	left: Pick<PlannedDebt, 'id' | 'balance' | 'monthlyRateBps'>,
	right: Pick<PlannedDebt, 'id' | 'balance' | 'monthlyRateBps'>
): number {
	if (left.monthlyRateBps !== right.monthlyRateBps) {
		return right.monthlyRateBps - left.monthlyRateBps;
	}
	if (left.balance !== right.balance) return right.balance - left.balance;
	return compareId(left.id, right.id);
}

/** Menor saldo primeiro; empate pela maior taxa, depois pelo `id`. */
function bySnowball(
	left: Pick<PlannedDebt, 'id' | 'balance' | 'monthlyRateBps'>,
	right: Pick<PlannedDebt, 'id' | 'balance' | 'monthlyRateBps'>
): number {
	if (left.balance !== right.balance) return left.balance - right.balance;
	if (left.monthlyRateBps !== right.monthlyRateBps) {
		return right.monthlyRateBps - left.monthlyRateBps;
	}
	return compareId(left.id, right.id);
}

function compareId(left: string, right: string): number {
	if (left < right) return -1;
	if (left > right) return 1;
	return 0;
}
