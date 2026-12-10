import type { Forecast } from '../forecast/forecast';
import type { Transaction } from '../ledger/domain/transaction';
import { type Recurring } from '../recurring/recurring';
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
export declare function resolveCycle(input: {
    month: string;
    asOf: string;
    income: BaseIncome;
    salaryDates: string[];
}): Cycle;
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
export declare function salaryCalendar(input: CycleInput): string[];
/**
 * Dias de salário do mês, sem repetição e em ordem. Quando `transactions` vem
 * no input, os salários reais vencem e os planejados só entram se não houver
 * nenhum real — a mesma escolha de `salaryDatesInMonth` do CLI. Sem
 * `transactions`, a resposta é só o planejado: recorrência ativa e previsão
 * mensal ou pontual, nunca a série diária.
 */
export declare function salaryDatesInMonth(input: {
    recurrings: Recurring[];
    forecasts: Forecast[];
    transactions?: Transaction[];
}, month: string): string[];
/**
 * Próximo salário depois de `after`: o real mais próximo vence qualquer
 * planejado, e o planejado é procurado mês a mês até 600 meses à frente.
 * Com `salaryDate` fixada, a busca parte do último dia do mês, como no CLI.
 */
export declare function nextSalaryDate(input: CycleInput, after: string): string | null;
/**
 * Renda que o ciclo usa como base. O salário real vence o planejado; com
 * `salaryDate` fixada, vale o real daquela data, senão o último real até ela,
 * senão o primeiro real, e só então o planejado. Mês sem salário nenhum devolve
 * zero com origem `none`, e aí `cycle.salary` também é `null`.
 */
export declare function baseIncome(input: CycleInput, cycle: Cycle): BaseIncome;
/**
 * Renda que abre o ciclo, sem depender da janela resolvida. `salaryCalendar` e
 * `resolveCycle` precisam dela antes de fechar as datas, então ela existe
 * separada; `baseIncome` só acrescenta a checagem de que o mês tem salário.
 */
export declare function openingIncome(input: CycleInput): BaseIncome;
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
export declare function cardWindow(input: {
    cycle: Cycle;
    salaryDates: string[];
    month: string;
}): {
    start: string;
    end: string;
};
