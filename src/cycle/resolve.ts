import {
	addDays,
	advanceMonth,
	daysBetween,
	daysInMonth,
	lastDayOfMonth,
	parts
} from '../calendar';
import type { Forecast } from '../forecast/forecast';
import type { Transaction } from '../ledger/domain/transaction';
import { appliesInMonth, occurrenceDate, type Recurring } from '../recurring/recurring';

/** Origem da renda que abre o ciclo. Sem salário real nem planejado, é `none`. */
export type IncomeSource = 'real' | 'planned' | 'none';

export interface BaseIncome {
	amount: number;
	source: IncomeSource;
}

/**
 * Período de planejamento. Abre no dia do salário e fecha na véspera do
 * próximo; sem salário no mês, é o mês civil inteiro.
 */
export interface Cycle {
	start: string;
	end: string;
	daysRemaining: number;
	/**
	 * Data do salário que abre o ciclo. Fica `null` quando não há salário, ainda
	 * que uma data fixada tenha aberto a janela: `salary` nomeia um salário, não
	 * uma âncora.
	 */
	salary: string | null;
	/** `true` quando não existe salário algum depois da abertura. */
	noNextIncome: boolean;
}

/**
 * Tudo o que o ciclo lê. O CLI busca esses dados no SQLite; aqui eles chegam
 * prontos, sem banco e sem relógio.
 */
export interface CycleInput {
	month: string;
	asOf: string;
	recurrings: Recurring[];
	forecasts: Forecast[];
	transactions: Transaction[];
	/** Data fixada do salário, equivalente a `--salary-date` no CLI. */
	salaryDate?: string;
}

/** Meses varridos atrás do próximo salário planejado, como no CLI. */
const PLANNED_HORIZON_MONTHS = 600;

interface SalaryDate {
	date: string;
	amount: number;
}

/**
 * Resolve o ciclo a partir do calendário de salários já montado por
 * `salaryCalendar`: a primeira data dentro do mês abre o ciclo e a seguinte o
 * fecha. Sem data no mês, o ciclo abre no dia 1; sem data alguma depois da
 * abertura, fecha no último dia do mês.
 *
 * `income` é a renda que o chamador resolveu com `openingIncome`. A janela vem
 * das datas; a renda decide só a declaração do mês: origem `none` significa
 * que não há salário, e aí `salary` é `null` mesmo quando o chamador fixou uma
 * data de abertura.
 */
export function resolveCycle(input: {
	month: string;
	asOf: string;
	income: BaseIncome;
	salaryDates: string[];
}): Cycle {
	const dates = [...new Set(input.salaryDates)].sort();
	const opening = dates.find((date) => date.slice(0, 7) === input.month) ?? null;
	const salary = input.income.source === 'none' ? null : opening;
	const start = opening ?? `${input.month}-01`;
	const next = dates.find((date) => date > start) ?? null;
	const end = next === null ? lastDayOfMonth(input.month) : addDays(next, -1);
	// Antes do início, o ciclo não tem mais dias do que o próprio tamanho; sem
	// o piso em `start`, uma consulta antecipada inflaria os dias restantes.
	const countingFrom = input.asOf < start ? start : input.asOf;
	const daysRemaining = Math.max(0, daysBetween(countingFrom, end) + 1);
	return { start, end, daysRemaining, salary, noNextIncome: next === null };
}

/**
 * Calendário de salários que o ciclo enxerga, em ordem: a abertura do mês e o
 * salário seguinte. É a ponte entre `CycleInput` e a assinatura de
 * `resolveCycle`, e reproduz a ordem de consulta do CLI:
 *
 * - a abertura é o primeiro salário real do mês, senão o primeiro planejado;
 * - o seguinte é o primeiro salário real depois da abertura, em qualquer mês,
 *   senão o primeiro planejado a partir do mês seguinte;
 * - com `salaryDate` fixada, a abertura é aquela data e o seguinte é procurado
 *   depois do fim do mês.
 */
export function salaryCalendar(input: CycleInput): string[] {
	const opening = input.salaryDate ?? salaryDatesInMonth(input, input.month)[0];
	const next = nextSalaryDate(input, opening ?? `${input.month}-01`);
	const dates = opening === undefined ? [] : [opening];
	if (next !== null) dates.push(next);
	return [...new Set(dates)].sort();
}

/**
 * Dias de salário do mês, sem repetição e em ordem. Quando `transactions` vem
 * no input, os salários reais vencem e os planejados só entram se não houver
 * nenhum real — a mesma escolha de `salaryDatesInMonth` do CLI. Sem
 * `transactions`, a resposta é só o planejado: recorrência ativa e previsão
 * mensal ou pontual, nunca a série diária.
 */
export function salaryDatesInMonth(
	input: { recurrings: Recurring[]; forecasts: Forecast[]; transactions?: Transaction[] },
	month: string
): string[] {
	const real = realSalariesInMonth(input.transactions ?? [], month).map(
		(transaction) => transaction.date
	);
	const dates =
		real.length > 0
			? real
			: plannedSalariesInMonth(input.recurrings, input.forecasts, month).map(
					(salary) => salary.date
				);
	return [...new Set(dates)].sort();
}

/**
 * Próximo salário depois de `after`: o real mais próximo vence qualquer
 * planejado, e o planejado é procurado mês a mês até 600 meses à frente.
 * Com `salaryDate` fixada, a busca parte do último dia do mês, como no CLI.
 */
export function nextSalaryDate(input: CycleInput, after: string): string | null {
	const boundary = input.salaryDate !== undefined ? lastDayOfMonth(input.month) : after;
	const nextReal = realSalaries(input.transactions)
		.map((transaction) => transaction.date)
		.filter((date) => date > boundary)
		.sort()[0];
	if (nextReal !== undefined) return nextReal;
	return nextPlannedSalary(input.recurrings, input.forecasts, input.month);
}

/**
 * Renda que o ciclo usa como base. O salário real vence o planejado; com
 * `salaryDate` fixada, vale o real daquela data, senão o último real até ela,
 * senão o primeiro real, e só então o planejado. Mês sem salário nenhum devolve
 * zero com origem `none`, e aí `cycle.salary` também é `null`.
 */
export function baseIncome(input: CycleInput, cycle: Cycle): BaseIncome {
	if (cycle.salary === null) return { amount: 0, source: 'none' };
	return openingIncome(input);
}

/**
 * Renda que abre o ciclo, sem depender da janela resolvida. `salaryCalendar` e
 * `resolveCycle` precisam dela antes de fechar as datas, então ela existe
 * separada; `baseIncome` só acrescenta a checagem de que o mês tem salário.
 */
export function openingIncome(input: CycleInput): BaseIncome {
	const real = realSalariesInMonth(input.transactions, input.month);
	const planned = plannedSalariesInMonth(input.recurrings, input.forecasts, input.month);
	if (input.salaryDate !== undefined) {
		const salaryDate = input.salaryDate;
		const exact = real.find((transaction) => transaction.date === salaryDate);
		const before = real.filter((transaction) => transaction.date <= salaryDate).at(-1);
		const chosen = exact ?? before ?? real[0];
		if (chosen !== undefined) return { amount: chosen.amount, source: 'real' };
		if (planned[0] !== undefined) return { amount: planned[0].amount, source: 'planned' };
		return { amount: 0, source: 'none' };
	}
	if (real[0] !== undefined) return { amount: real[0].amount, source: 'real' };
	if (planned[0] !== undefined) return { amount: planned[0].amount, source: 'planned' };
	return { amount: 0, source: 'none' };
}

/**
 * Janela de competência do cartão dentro do ciclo. Se o primeiro salário do
 * mês do ciclo ainda não chegou quando ele abre, a janela começa no dia 1;
 * senão, começa na abertura do ciclo. O fim é sempre o fim do ciclo.
 *
 * `salaryDates` é o calendário do mês como o CLI monta em `salaryDatesInMonth`:
 * os salários reais e, só quando não há nenhum, os planejados. `month` é a
 * competência pedida; `resolveCycle` sempre abre o ciclo dentro dela, então a
 * janela e o dia 1 caem no mesmo mês.
 */
export function cardWindow(input: {
	cycle: Cycle;
	salaryDates: string[];
	month: string;
}): { start: string; end: string } {
	const firstSalary = input.salaryDates
		.filter((date) => date.slice(0, 7) === input.month)
		.sort()[0];
	const opensMonth = firstSalary === undefined || firstSalary >= input.cycle.start;
	return {
		start: opensMonth ? `${input.month}-01` : input.cycle.start,
		end: input.cycle.end
	};
}

function realSalaries(transactions: Transaction[]): Transaction[] {
	return transactions
		.filter(
			(transaction) => transaction.type === 'income' && transaction.category === 'salary'
		)
		.sort(byDateThenId);
}

function realSalariesInMonth(transactions: Transaction[], month: string): Transaction[] {
	return realSalaries(transactions).filter((transaction) => transaction.date.slice(0, 7) === month);
}

function byDateThenId(left: Transaction, right: Transaction): number {
	if (left.date < right.date) return -1;
	if (left.date > right.date) return 1;
	if (left.id < right.id) return -1;
	if (left.id > right.id) return 1;
	return 0;
}

/**
 * Primeiro salário planejado a partir do mês seguinte ao pedido, como no CLI:
 * o mês corrente já foi resolvido pela abertura.
 */
function nextPlannedSalary(
	recurrings: Recurring[],
	forecasts: Forecast[],
	month: string
): string | null {
	let cursor = advanceMonth(month, 1);
	for (let index = 0; index < PLANNED_HORIZON_MONTHS; index++) {
		const planned = plannedSalariesInMonth(recurrings, forecasts, cursor);
		if (planned[0] !== undefined) return planned[0].date;
		cursor = advanceMonth(cursor, 1);
	}
	return null;
}

function plannedSalariesInMonth(
	recurrings: Recurring[],
	forecasts: Forecast[],
	month: string
): SalaryDate[] {
	const salaries: SalaryDate[] = [];
	for (const recurring of recurrings) {
		const date = recurringSalaryDate(recurring, month);
		if (date !== null) salaries.push({ date, amount: recurring.expectedAmount });
	}
	for (const forecast of forecasts) {
		const date = forecastSalaryDate(forecast, month);
		if (date === null) continue;
		salaries.push({ date, amount: forecast.amountsByDay?.[date] ?? forecast.amount });
	}
	// Mesma ordem do CLI: por data, e a ordem de entrada decide o empate.
	return salaries.sort((left, right) =>
		left.date < right.date ? -1 : left.date > right.date ? 1 : 0
	);
}

function recurringSalaryDate(recurring: Recurring, month: string): string | null {
	if (!recurring.active || recurring.type !== 'income') return null;
	if (recurring.category !== 'salary' || !appliesInMonth(recurring, month)) return null;
	return occurrenceDate(recurring, month);
}

function forecastSalaryDate(forecast: Forecast, month: string): string | null {
	if (forecast.type !== 'income' || forecast.category !== 'salary') return null;
	if (forecast.frequency === 'daily') return null;
	if (forecast.frequency === 'once') {
		return forecast.date.slice(0, 7) === month ? forecast.date : null;
	}
	const [year, number] = month.split('-').map(Number);
	const day = parts(forecast.date).day;
	if (day > daysInMonth(year, number)) return null;
	const date = `${month}-${String(day).padStart(2, '0')}`;
	if (date < forecast.date) return null;
	if (forecast.endsOn && date > forecast.endsOn) return null;
	if (forecast.excludedDates?.includes(date)) return null;
	return date;
}
