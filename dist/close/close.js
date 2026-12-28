import { addDays, daysInMonth, monthsBetween, parts, weekday } from '../calendar';
import { isBandCategory } from '../band/basis';
import { collectCommitted, collectRealized } from '../band/collect';
import { CATEGORIES } from '../categories/catalog';
import { openingIncome, resolveCycle, salaryCalendar } from '../cycle/resolve';
import { amountOnDay, occursOnDay } from '../forecast/forecast';
import { DomainError } from '../ledger/domain/error';
import { occurrenceDate } from '../recurring/recurring';
/**
 * Fechamento mensal da RFC-014. O planejado usa o teto quando a categoria tem
 * orçamento e a base não é `card`; sem teto, soma recorrências e previsões
 * esperadas na janela. O realizado segue a base pedida, e os subtotais de
 * caixa e cartão saem sempre completos.
 *
 * Mês depois de `asOf` lança `invalid_amount`. Mês igual a `asOf` devolve
 * `status: 'provisional'` e aviso `month_open`.
 */
export function closeMonth(input) {
    if (input.asOf.slice(0, 7) < input.month)
        throw new DomainError('invalid_amount');
    const catalog = input.catalog ?? CATEGORIES;
    const cycle = closeCycle(input);
    const { cash, card } = closeActivity(input, cycle, catalog);
    const budgets = new Map(input.budgets.map((budget) => [budget.category, budget.ceiling]));
    const cashPlan = plannedCash(input, cycle, budgets, catalog);
    const cardPlan = plannedCard(input, cycle, catalog);
    const cashActual = sumActivity(cash.expenses);
    const cardActual = sumActivity(card.expenses);
    const subtotals = {
        cash: {
            planned: sumPlan(cashPlan),
            actual: sumValues(cashActual)
        },
        card: {
            planned: sumPlan(cardPlan),
            actual: sumValues(cardActual)
        },
        total: {
            planned: sumPlan(cashPlan) + sumPlan(cardPlan),
            actual: sumValues(cashActual) + sumValues(cardActual)
        }
    };
    const categories = selectedCategories(input.basis, budgets, cashPlan, cardPlan, cashActual, cardActual);
    const planned = categories.reduce((total, row) => total + row.planned, 0);
    const actual = categories.reduce((total, row) => total + row.actual, 0);
    const variance = planned - actual;
    const selected = input.basis === 'cash'
        ? cash
        : input.basis === 'card'
            ? card
            : { expenses: [...cash.expenses, ...card.expenses], commitments: [...cash.commitments, ...card.commitments] };
    const openCommitments = selected.commitments.reduce((total, item) => total + item.amount, 0);
    const warnings = [];
    if (input.asOf.slice(0, 7) === input.month)
        warnings.push('month_open');
    if (openCommitments > 0)
        warnings.push('open_commitments');
    const close = {
        month: input.month,
        cycle: { start: cycle.start, end: cycle.end },
        basis: input.basis,
        status: warnings.includes('month_open') ? 'provisional' : 'closed',
        planned,
        actual,
        variance,
        varianceBps: planned !== 0 ? Math.round((variance * 10000) / planned) : null,
        categories,
        subtotals,
        note: input.note ?? null,
        openCommitments,
        warnings
    };
    if (input.items) {
        close.transactions = sortExpenses(selected.expenses).map((expense) => ({
            id: expense.id,
            date: expense.date,
            amount: expense.amount,
            description: expense.description,
            source: expense.source,
            category: expense.category
        }));
        close.commitments = sortCommitments(selected.commitments).map((item) => ({
            id: item.id,
            date: item.date,
            amount: item.amount,
            name: item.name,
            source: item.source,
            category: item.category
        }));
    }
    return close;
}
/**
 * `month` força o mês civil: `resolveCycle` sem datas de salário abre no dia 1
 * e fecha no último. `salary` usa o calendário que o ciclo já monta.
 */
function closeCycle(input) {
    if (input.cycle === 'month') {
        return resolveCycle({
            month: input.month,
            asOf: input.asOf,
            income: { amount: 0, source: 'none' },
            salaryDates: []
        });
    }
    const cycleInput = {
        month: input.month,
        asOf: input.asOf,
        recurrings: input.recurrings,
        forecasts: input.forecasts,
        transactions: input.transactions
    };
    return resolveCycle({
        month: input.month,
        asOf: input.asOf,
        income: openingIncome(cycleInput),
        salaryDates: salaryCalendar(cycleInput)
    });
}
function closeActivity(input, cycle, catalog) {
    const cashBand = {
        accounts: input.accounts,
        transactions: input.transactions,
        recurrings: input.recurrings,
        forecasts: input.forecasts,
        cards: [],
        cycle,
        basis: 'cash',
        asOf: input.asOf,
        catalog
    };
    const cashRealized = collectRealized(cashBand);
    const cashCommitted = collectCommitted(cashBand);
    const cash = {
        expenses: cashRealized.expenses,
        commitments: cashCommitted.commitments
    };
    const cutoff = input.asOf < cycle.end ? input.asOf : cycle.end;
    const cardExpenses = [];
    const cardCommitments = [];
    for (const transaction of input.transactions) {
        if (transaction.type !== 'card-expense')
            continue;
        if (!isBandCategory(transaction.category, catalog))
            continue;
        if (transaction.date < cycle.start || transaction.date > cycle.end)
            continue;
        if (transaction.date <= cutoff) {
            cardExpenses.push({
                date: transaction.date,
                description: transaction.description,
                amount: transaction.amount,
                category: transaction.category,
                source: 'transaction',
                id: transaction.id
            });
        }
        else {
            cardCommitments.push({
                date: transaction.date,
                name: transaction.description,
                amount: transaction.amount,
                category: transaction.category,
                source: 'transaction',
                id: transaction.id
            });
        }
    }
    for (const recurring of input.recurrings) {
        if (!recurring.active || recurring.type !== 'expense')
            continue;
        if (recurring.cardId === undefined)
            continue;
        if (!isBandCategory(recurring.category, catalog))
            continue;
        for (const month of monthsBetween(cycle.start.slice(0, 7), cycle.end.slice(0, 7))) {
            const date = occurrenceDate(recurring, month);
            if (date === null || date < cycle.start || date > cycle.end)
                continue;
            if (recurring.statusByMonth[month] === 'paid')
                continue;
            cardCommitments.push({
                date,
                name: recurring.name,
                amount: recurring.expectedAmount,
                category: recurring.category,
                source: 'recurring',
                id: recurring.id
            });
        }
    }
    return {
        cash,
        card: {
            expenses: cardExpenses,
            commitments: cardCommitments
        }
    };
}
/**
 * Planejado do caixa: teto quando existe orçamento para a categoria; nos
 * demais casos, recorrências e previsões de caixa esperadas na janela.
 */
function plannedCash(input, cycle, budgets, catalog) {
    const plan = new Map();
    for (const [category, ceiling] of budgets) {
        if (!isBandCategory(category, catalog))
            continue;
        plan.set(category, { amount: ceiling, recurring: false, forecast: false });
    }
    addRecurringExpected(plan, input.recurrings, cycle, catalog, (recurring) => recurring.cardId === undefined, budgets);
    addForecastExpected(plan, input.forecasts, cycle, catalog, budgets);
    return plan;
}
/**
 * Planejado do cartão: a base `card` ignora o orçamento da RFC-008 e usa só
 * recorrências esperadas no cartão.
 */
function plannedCard(input, cycle, catalog) {
    const plan = new Map();
    addRecurringExpected(plan, input.recurrings, cycle, catalog, (recurring) => recurring.cardId !== undefined, new Map());
    return plan;
}
function addRecurringExpected(plan, recurrings, cycle, catalog, accept, budgets) {
    for (const recurring of recurrings) {
        if (!recurring.active || recurring.type !== 'expense')
            continue;
        if (!accept(recurring))
            continue;
        if (!isBandCategory(recurring.category, catalog))
            continue;
        if (budgets.has(recurring.category))
            continue;
        for (const month of monthsBetween(cycle.start.slice(0, 7), cycle.end.slice(0, 7))) {
            const date = occurrenceDate(recurring, month);
            if (date === null || date < cycle.start || date > cycle.end)
                continue;
            addPlan(plan, recurring.category, recurring.expectedAmount, 'recurring');
        }
    }
}
function addForecastExpected(plan, forecasts, cycle, catalog, budgets) {
    for (const forecast of forecasts) {
        if (forecast.type !== 'expense')
            continue;
        const category = forecast.category;
        if (category === undefined || !isBandCategory(category, catalog))
            continue;
        if (budgets.has(category))
            continue;
        for (const date of forecastDatesInCycle(forecast, cycle)) {
            addPlan(plan, category, amountOnDay(forecast, date), 'forecast');
        }
    }
}
function forecastDatesInCycle(forecast, cycle) {
    if (forecast.frequency === 'daily') {
        const dates = [];
        for (const date of datesBetween(cycle.start, cycle.end)) {
            if (date < forecast.date)
                continue;
            if (forecast.endsOn !== undefined && date > forecast.endsOn)
                continue;
            if (forecast.excludedDates?.includes(date))
                continue;
            if (!(forecast.weekdays ?? []).includes(weekday(date)))
                continue;
            dates.push(date);
        }
        return dates;
    }
    const dates = [];
    for (const month of monthsBetween(cycle.start.slice(0, 7), cycle.end.slice(0, 7))) {
        const [year, number] = month.split('-').map(Number);
        const day = parts(forecast.date).day;
        if (day > daysInMonth(year, number))
            continue;
        const date = `${month}-${String(day).padStart(2, '0')}`;
        if (date < cycle.start || date > cycle.end)
            continue;
        if (!occursOnDay(forecast, date))
            continue;
        dates.push(date);
    }
    return dates;
}
function addPlan(plan, category, amount, source) {
    const current = plan.get(category) ?? { amount: 0, recurring: false, forecast: false };
    current.amount += amount;
    if (source === 'recurring')
        current.recurring = true;
    else
        current.forecast = true;
    plan.set(category, current);
}
function selectedCategories(basis, budgets, cashPlan, cardPlan, cashActual, cardActual) {
    const categories = new Set();
    if (basis === 'cash') {
        for (const key of cashPlan.keys())
            categories.add(key);
        for (const key of cashActual.keys())
            categories.add(key);
    }
    else if (basis === 'card') {
        for (const key of cardPlan.keys())
            categories.add(key);
        for (const key of cardActual.keys())
            categories.add(key);
    }
    else {
        for (const key of budgets.keys())
            categories.add(key);
        for (const key of cashPlan.keys())
            categories.add(key);
        for (const key of cardPlan.keys())
            categories.add(key);
        for (const key of cashActual.keys())
            categories.add(key);
        for (const key of cardActual.keys())
            categories.add(key);
    }
    const rows = [];
    for (const category of categories) {
        let planned = 0;
        let actual = 0;
        if (basis === 'cash') {
            const line = cashPlan.get(category);
            planned = line?.amount ?? 0;
            actual = cashActual.get(category) ?? 0;
        }
        else if (basis === 'card') {
            const line = cardPlan.get(category);
            planned = line?.amount ?? 0;
            actual = cardActual.get(category) ?? 0;
        }
        else {
            const ceiling = budgets.get(category);
            if (ceiling !== undefined) {
                planned = ceiling;
            }
            else {
                planned = (cashPlan.get(category)?.amount ?? 0) + (cardPlan.get(category)?.amount ?? 0);
            }
            actual = (cashActual.get(category) ?? 0) + (cardActual.get(category) ?? 0);
        }
        rows.push(categoryRow(category, planned, actual, plannedSource(basis, category, budgets, cashPlan, cardPlan)));
    }
    return rows.sort((left, right) => compareCategory(left.category, right.category));
}
function plannedSource(basis, category, budgets, cashPlan, cardPlan) {
    if (basis !== 'card' && budgets.has(category))
        return 'budget';
    if (basis === 'cash') {
        const line = cashPlan.get(category);
        if (!line)
            return 'none';
        if (line.recurring && line.forecast)
            return 'mixed';
        if (line.recurring)
            return 'recurring';
        if (line.forecast)
            return 'forecast';
        return 'none';
    }
    if (basis === 'card') {
        const line = cardPlan.get(category);
        if (!line)
            return 'none';
        return line.recurring || line.forecast ? 'recurring' : 'none';
    }
    const cash = cashPlan.get(category);
    const card = cardPlan.get(category);
    const recurring = Boolean(cash?.recurring) || Boolean(card?.recurring);
    const forecast = Boolean(cash?.forecast);
    if (recurring && forecast)
        return 'mixed';
    if (recurring)
        return 'recurring';
    if (forecast)
        return 'forecast';
    return 'none';
}
function categoryRow(category, planned, actual, source) {
    const variance = planned - actual;
    return {
        category,
        planned,
        actual,
        variance,
        varianceBps: planned !== 0 ? Math.round((variance * 10000) / planned) : null,
        status: categoryStatus(planned, actual, variance),
        plannedSource: source
    };
}
function categoryStatus(planned, actual, variance) {
    if (planned === 0)
        return actual === 0 ? 'on' : 'over';
    const threshold = Math.max(100, Math.round((planned * 5) / 100));
    if (Math.abs(variance) <= threshold)
        return 'on';
    return variance > 0 ? 'under' : 'over';
}
function sumActivity(expenses) {
    const totals = new Map();
    for (const expense of expenses) {
        totals.set(expense.category, (totals.get(expense.category) ?? 0) + expense.amount);
    }
    return totals;
}
function sumPlan(plan) {
    let total = 0;
    for (const line of plan.values())
        total += line.amount;
    return total;
}
function sumValues(values) {
    let total = 0;
    for (const value of values.values())
        total += value;
    return total;
}
function sortExpenses(expenses) {
    return [...expenses].sort(byDateThenId);
}
function sortCommitments(commitments) {
    return [...commitments].sort(byDateThenId);
}
function byDateThenId(left, right) {
    if (left.date < right.date)
        return -1;
    if (left.date > right.date)
        return 1;
    if (left.id < right.id)
        return -1;
    if (left.id > right.id)
        return 1;
    return 0;
}
function datesBetween(start, end) {
    const dates = [];
    if (end < start)
        return dates;
    let cursor = start;
    while (cursor <= end && dates.length < 4000) {
        dates.push(cursor);
        cursor = addDays(cursor, 1);
    }
    return dates;
}
function compareCategory(left, right) {
    if (left < right)
        return -1;
    if (left > right)
        return 1;
    return 0;
}
//# sourceMappingURL=close.js.map