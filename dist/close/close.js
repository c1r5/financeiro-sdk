import { isBandCategory } from '../band/basis';
import { collectCommitted, collectRealized } from '../band/collect';
import { categoryConsumption } from '../budget/consumption';
import { openingIncome, resolveCycle, salaryCalendar } from '../cycle/resolve';
import { DomainError } from '../ledger/domain/error';
/**
 * Documento de fechamento: teto contra realizado, por categoria. A mesma
 * entrada devolve a mesma saída; o carimbo `closedAt` fica no cliente.
 *
 * `cash` usa a coleta da faixa sem cartão. `card` soma só `card-expense` pela
 * data da compra na janela. `all` soma os dois. `invoice-payment` e `transfer`
 * não entram em nenhuma base.
 *
 * Mês depois de `asOf` lança `invalid_amount`. Mês igual a `asOf` avisa
 * `month_open`.
 */
export function closeMonth(input) {
    if (input.asOf.slice(0, 7) < input.month)
        throw new DomainError('invalid_amount');
    const cycle = closeCycle(input);
    const { spent, committed } = closeActivity(input, cycle);
    const rows = categoryConsumption(input.budgets, spent, []);
    const planned = rows.reduce((total, row) => total + row.ceiling, 0);
    const actual = rows.reduce((total, row) => total + row.spent, 0);
    const variance = planned - actual;
    const warnings = [];
    if (input.asOf.slice(0, 7) === input.month)
        warnings.push('month_open');
    return {
        month: input.month,
        cycle: { start: cycle.start, end: cycle.end },
        basis: input.basis,
        planned,
        actual,
        variance,
        varianceBps: planned !== 0 ? Math.round((variance * 10000) / planned) : null,
        categories: rows.map((row) => ({
            category: row.category,
            planned: row.ceiling,
            actual: row.spent,
            variance: row.ceiling - row.spent
        })),
        openCommitments: committed,
        warnings
    };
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
function closeActivity(input, cycle) {
    const spent = [];
    let committed = 0;
    if (input.basis === 'cash' || input.basis === 'all') {
        const band = {
            accounts: input.accounts,
            transactions: input.transactions,
            recurrings: input.recurrings,
            forecasts: input.forecasts,
            cards: [],
            cycle,
            basis: 'cash',
            asOf: input.asOf
        };
        for (const expense of collectRealized(band).expenses) {
            spent.push({ category: expense.category, amount: expense.amount });
        }
        committed += collectCommitted(band).total;
    }
    if (input.basis === 'card' || input.basis === 'all') {
        const cutoff = input.asOf < cycle.end ? input.asOf : cycle.end;
        for (const transaction of input.transactions) {
            if (transaction.type !== 'card-expense')
                continue;
            if (!isBandCategory(transaction.category))
                continue;
            if (transaction.date < cycle.start || transaction.date > cycle.end)
                continue;
            if (transaction.date <= cutoff) {
                spent.push({ category: transaction.category, amount: transaction.amount });
                continue;
            }
            committed += transaction.amount;
        }
    }
    return { spent, committed };
}
//# sourceMappingURL=close.js.map