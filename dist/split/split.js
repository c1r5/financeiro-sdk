import { isDebt } from '../categories/catalog';
import { advanceMonth } from '../calendar';
import { filterByMonth } from '../ledger/domain/filter-entries';
import { occursInMonth } from '../forecast/forecast';
import { invoiceEvents } from '../projection/projection';
import { appliesInMonth, occurrenceDate, statusInMonth } from '../recurring/recurring';
function byDate(a, b) {
    if (a.date < b.date)
        return -1;
    if (a.date > b.date)
        return 1;
    return 0;
}
function monthAt(year, month, offset) {
    const monthRef = advanceMonth(`${year}-${String(month).padStart(2, '0')}`, offset);
    const [yearIter, monthIter] = monthRef.split('-').map(Number);
    return { year: yearIter, month: monthIter, monthRef };
}
export function calculateSplit(params) {
    const { recurrings, forecasts, month, year, split } = params;
    const monthRef = `${year}-${String(month).padStart(2, '0')}`;
    const totalRecurrings = recurrings
        .filter((r) => r.active && r.type === 'income' && appliesInMonth(r, monthRef))
        .reduce((total, r) => total + r.expectedAmount, 0);
    const totalForecasts = forecasts
        .filter((g) => g.type === 'income' && occursInMonth(g, monthRef))
        .reduce((total, g) => total + g.amount, 0);
    const totalIncome = totalRecurrings + totalForecasts;
    const debts = Math.round((totalIncome * split.debts) / 100);
    const reserve = Math.round((totalIncome * split.reserve) / 100);
    const general = totalIncome - debts - reserve;
    return { totalIncome, general, debts, reserve };
}
export function debtUsage(params) {
    const { recurrings, transactions, forecasts, cards, month, year, today } = params;
    const monthRef = `${year}-${String(month).padStart(2, '0')}`;
    const debtRecurrings = recurrings.filter((r) => r.active && r.type === 'expense' && isDebt(r.category));
    const forecastsToPay = forecasts
        .filter((g) => g.type === 'expense' && isDebt(g.category) && occursInMonth(g, monthRef))
        .map((g) => {
        const lineDate = g.frequency === 'monthly' ? `${monthRef}-${g.date.slice(-2)}` : g.date;
        return {
            id: `prev:${g.id}`,
            description: g.name,
            amount: g.amount,
            date: lineDate,
            source: 'forecast',
            actionable: true,
            ref: { type: 'simulation', item: g, occurrenceDate: lineDate }
        };
    });
    const recurringsToPay = debtRecurrings.flatMap((r) => {
        const date = occurrenceDate(r, monthRef);
        if (!date || statusInMonth(r, monthRef) !== 'scheduled')
            return [];
        return [
            {
                id: `rec:${r.id}`,
                description: r.name,
                amount: r.expectedAmount,
                date,
                source: 'recurring',
                actionable: true,
                ref: { type: 'recurring', recurring: r, monthRef }
            }
        ];
    });
    const recurringPaymentIds = new Set(debtRecurrings.flatMap((r) => Object.values(r.paymentsByMonth ?? {})));
    const invoicesToPay = invoiceEvents({
        cards,
        transactions: transactions.filter((t) => !recurringPaymentIds.has(t.id)),
        today
    })
        .filter((ev) => ev.date.slice(0, 7) === monthRef)
        .map((ev) => ({
        id: `fat:${ev.cardId}:${ev.date}`,
        description: ev.name,
        amount: ev.amount,
        date: ev.date,
        source: 'invoice',
        actionable: true,
        ref: {
            type: 'invoice',
            cardId: ev.cardId,
            invoiceReference: ev.invoiceReference,
            amount: ev.amount,
            dueDate: ev.date
        }
    }));
    const toPay = [...forecastsToPay, ...recurringsToPay, ...invoicesToPay];
    const transactionsById = new Map(transactions.map((t) => [t.id, t]));
    const paidRecurrings = debtRecurrings.flatMap((r) => {
        const date = occurrenceDate(r, monthRef);
        if (!date || statusInMonth(r, monthRef) !== 'paid')
            return [];
        const paymentTransactionId = r.paymentsByMonth?.[monthRef];
        const transaction = paymentTransactionId ? transactionsById.get(paymentTransactionId) : undefined;
        return [
            {
                id: `rec:${r.id}`,
                description: r.name,
                amount: transaction ? transaction.amount : r.expectedAmount,
                date: transaction?.date ?? date,
                source: 'recurring',
                actionable: true,
                ref: { type: 'recurring', recurring: r, monthRef, paymentTransactionId }
            }
        ];
    });
    const paidOneOffs = filterByMonth(transactions, month, year)
        .filter((t) => t.type === 'expense' && isDebt(t.category) && !recurringPaymentIds.has(t.id))
        .map((t) => ({
        id: `txn:${t.id}`,
        description: t.description,
        amount: t.amount,
        date: t.date,
        source: 'transaction',
        actionable: false,
        ref: null
    }));
    const paid = [...paidRecurrings, ...paidOneOffs];
    const sum = (lines) => lines.reduce((total, l) => total + l.amount, 0);
    return {
        toPay: [...toPay].sort(byDate),
        paid: [...paid].sort(byDate),
        totalToPay: sum(toPay),
        totalPaid: sum(paid)
    };
}
export function projectDebtCost(params) {
    const { recurrings, forecasts, split, month, year } = params;
    const horizons = (params.horizons ?? [3, 6, 12]).filter((h) => h > 0);
    if (horizons.length === 0)
        return [];
    const maxMonths = Math.max(...horizons);
    const debtRecurrings = recurrings.filter((r) => r.active && r.type === 'expense' && isDebt(r.category));
    const debtForecasts = forecasts.filter((g) => g.type === 'expense' && isDebt(g.category));
    let accumulatedCost = 0;
    let bucketAccumulated = 0;
    const snapshots = [];
    for (let i = 0; i < maxMonths; i++) {
        const target = monthAt(year, month, i);
        const recurringsCost = debtRecurrings
            .filter((r) => appliesInMonth(r, target.monthRef))
            .reduce((total, r) => total + r.expectedAmount, 0);
        const forecastsCost = debtForecasts
            .filter((g) => occursInMonth(g, target.monthRef))
            .reduce((total, g) => total + g.amount, 0);
        accumulatedCost += recurringsCost + forecastsCost;
        bucketAccumulated += calculateSplit({
            recurrings,
            forecasts,
            month: target.month,
            year: target.year,
            split
        }).debts;
        const months = i + 1;
        if (horizons.includes(months)) {
            snapshots.push({
                months,
                debtCost: accumulatedCost,
                bucketAccumulated,
                excess: Math.max(0, accumulatedCost - bucketAccumulated)
            });
        }
    }
    return snapshots;
}
export function accumulatedReserve(accounts, balances) {
    const reserveIds = new Set(accounts
        .filter((c) => c.active && c.type === 'savings' && c.category === 'reserve')
        .map((c) => c.id));
    return balances.filter((s) => reserveIds.has(s.account.id)).reduce((total, s) => total + s.balance, 0);
}
export function projectedIncome(transactions, month, year) {
    return filterByMonth(transactions, month, year)
        .filter((t) => t.type === 'income')
        .reduce((total, t) => total + t.amount, 0);
}
//# sourceMappingURL=split.js.map