import { monthsBetween } from '../calendar';
import { DomainError } from '../ledger/domain/error';
import { Money } from '../ledger/domain/money';
import type { Recurring } from '../recurring/recurring';

/** Um movimento do fundo. O `kind` carrega a direção e `amount` é a magnitude. */
export interface FundMovement {
	id?: string;
	date: string;
	amount: number;
	kind: 'accrue' | 'deposit' | 'spend' | 'adjust';
	transactionId?: string;
	note?: string;
}

/**
 * Provisão para despesa irregular: alvo, vencimento e movimentos. O saldo não
 * mora aqui, é sempre derivado por `fundStatus`.
 */
export interface Fund {
	id: string;
	name: string;
	category: string;
	target: number;
	due: string;
	start: string;
	accountId?: string;
	active: boolean;
	createdAt?: string;
	updatedAt?: string;
	movements: FundMovement[];
}

/**
 * Provisão do fundo em `asOf`, derivada dos movimentos. `funded` soma o que
 * entrou e subtrai o que saiu; `remaining` pode ficar negativo quando o gasto
 * passou do aporte, para o estouro não sumir.
 *
 * A contagem começa em `asOf`: o aporte olha os meses que ainda restam, não os
 * já passados. `start` entra na entrada porque o cliente o exibe, mas não pesa
 * na conta.
 *
 * Movimento pode chegar das duas formas: com `kind`, onde o valor é magnitude,
 * como no `Money`; ou só com data e valor já sinalizado, onde o gasto é
 * negativo. A segunda forma aceita os movimentos do fundo sem remapear.
 */
export interface FundAccrual {
	funded: number;
	spent: number;
	balance: number;
	remaining: number;
	monthsLeft: number;
	monthlyNeeded: number;
	progressBps: number;
	status: 'funding' | 'met' | 'overdue' | 'overspent';
	warnings: Array<'fund_overspent'>;
}

export function fundAccrual(input: {
	target: number;
	due: string;
	start: string;
	movements: Array<{ date: string; amount: number; kind?: FundMovement['kind'] }>;
	asOf: string;
}): { funded: number; remaining: number; monthlySuggestion: number; monthsLeft: number } {
	let funded = 0;
	for (const movement of input.movements) {
		if (movement.date > input.asOf) continue;
		funded += signed(movement);
	}

	const remaining = input.target - funded;
	const monthsLeft = countMonthsLeft(input.asOf, input.due);
	const monthlySuggestion =
		monthsLeft === 0 ? 0 : Math.ceil(Math.max(0, remaining) / monthsLeft);

	return { funded, remaining, monthlySuggestion, monthsLeft };
}

/**
 * Gasto do fundo: devolve um fundo novo com o movimento anexado, sem tocar no
 * recebido. O gasto é dado do cliente, então não gera lançamento nem entra na
 * faixa; `collectRealized` continua sendo a única regra de gasto.
 */
export function fundAccrue(
	fund: Fund,
	amount: number,
	date: string,
	movementId: string,
	note?: string
): { fund: Fund; movement: FundMovement } {
	if (!Money.isValid(amount) || amount <= 0) throw new DomainError('invalid_amount');
	const movement: FundMovement = {
		id: movementId,
		date,
		amount: Money.from(amount).value,
		kind: 'accrue',
		...(note !== undefined ? { note } : {})
	};
	return { fund: { ...fund, movements: [...fund.movements, movement] }, movement };
}

export function fundSpend(
	fund: Fund,
	amount: number,
	date: string,
	movementId = '',
	note?: string,
	transactionId?: string
): { fund: Fund; movement: FundMovement } {
	// `Money.from` normaliza a magnitude, então o sinal é conferido antes: o
	// gasto chega positivo e zero ou negativo não é gasto.
	if (!Money.isValid(amount) || amount <= 0) throw new DomainError('invalid_amount');
	const movement: FundMovement = {
		id: movementId,
		date,
		amount: Money.from(amount).value,
		kind: 'spend',
		...(note !== undefined ? { note } : {}),
		...(transactionId !== undefined ? { transactionId } : {})
	};
	return { fund: { ...fund, movements: [...fund.movements, movement] }, movement };
}

/**
 * Dica, não bloqueio: o fundo e a recorrência podem planejar o mesmo gasto duas
 * vezes. Compara com as recorrências ativas da mesma categoria, sem diferenciar
 * caixa e sem depender de locale.
 */
export function possibleDuplicate(
	name: string,
	category: string,
	activeRecurrings: Recurring[]
): boolean {
	const wantedName = normalize(name);
	const wantedCategory = normalize(category);
	return activeRecurrings.some(
		(recurring) =>
			recurring.active &&
			normalize(recurring.category) === wantedCategory &&
			normalize(recurring.name) === wantedName
	);
}

/** `trim`, minúsculas e espaços colapsados. */
function normalize(value: string): string {
	return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Sinal do movimento: com `kind`, a direção vem dele; sem, o próprio `amount`. */
function signed(movement: { amount: number; kind?: FundMovement['kind'] }): number {
	if (movement.kind === 'spend') return -Math.abs(movement.amount);
	if (movement.kind === 'accrue' || movement.kind === 'deposit') return Math.abs(movement.amount);
	if (movement.kind === 'adjust') return movement.amount;
	return movement.amount;
}

export function fundStatus(fund: Fund, asOf: string): FundAccrual {
	const movements = fund.movements.filter((movement) => movement.date <= asOf);
	const funded = movements
		.filter((movement) => {
			if (movement.kind === 'adjust') return movement.amount > 0;
			return movement.kind === 'accrue' || movement.kind === 'deposit';
		})
		.reduce((total, movement) => total + Math.abs(movement.amount), 0);
	const spent = movements
		.filter((movement) => {
			if (movement.kind === 'adjust') return movement.amount < 0;
			return movement.kind === 'spend';
		})
		.reduce((total, movement) => total + Math.abs(movement.amount), 0);
	const balance = funded - spent;
	const remaining = Math.max(0, fund.target - balance);
	const overdue = fund.due < asOf;
	const hasContributionThisMonth = movements.some(
		(movement) =>
			(movement.kind === 'accrue' || movement.kind === 'deposit' || movement.kind === 'adjust') &&
			movement.amount > 0 &&
			movement.date.slice(0, 7) === asOf.slice(0, 7)
	);
	const monthsLeft = overdue
		? 1
		: Math.max(1, countMonthsLeft(asOf, fund.due) - (hasContributionThisMonth ? 1 : 0));
	const monthlyNeeded = remaining > 0 ? Math.ceil(remaining / monthsLeft) : 0;
	const status = balance < 0 ? 'overspent' : balance >= fund.target ? 'met' : overdue ? 'overdue' : 'funding';
	const warnings: FundAccrual['warnings'] = status === 'overspent' ? ['fund_overspent'] : [];
	const progressBps = fund.target > 0 ? Math.round((balance * 10000) / fund.target) : 0;
	return {
		funded,
		spent,
		balance,
		remaining,
		monthsLeft,
		monthlyNeeded,
		progressBps,
		status,
		warnings
	};
}

/**
 * Meses civis de `asOf` até `due`, incluindo os dois extremos: `2026-12` a
 * `2027-01` dá 2. `monthsBetween` já é inclusiva nas duas pontas, então a
 * contagem local só zera o vencimento no passado; a comparação é pela data
 * inteira porque o mesmo mês pode já ter passado.
 */
function countMonthsLeft(asOf: string, due: string): number {
	if (due < asOf) return 0;
	return monthsBetween(asOf.slice(0, 7), due.slice(0, 7)).length;
}
