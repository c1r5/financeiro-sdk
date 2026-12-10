import { Money } from '../ledger/domain/money';
import { appliesInMonth } from './occurrence';
import { paidAmount, validPaidOn, withoutEntry } from '../occurrence/payment';
export function createRecurring(input) {
    const recurring = {
        id: input.id,
        name: input.name,
        category: input.category,
        type: input.type,
        expectedAmount: Money.from(input.expectedAmount).value,
        dueDay: input.dueDay,
        startsOn: input.startsOn,
        accountId: input.accountId,
        active: true,
        statusByMonth: {},
        createdAt: input.createdAt
    };
    if (input.endsOn)
        recurring.endsOn = input.endsOn;
    if (input.cardId)
        recurring.cardId = input.cardId;
    return recurring;
}
export function statusInMonth(recurring, monthRef) {
    return recurring.statusByMonth[monthRef] === 'paid' ? 'paid' : 'scheduled';
}
export function markPaid(recurring, monthRef, payment) {
    const paidOn = validPaidOn(payment.paidOn, payment.today, recurring.startsOn);
    return {
        ...recurring,
        statusByMonth: { ...recurring.statusByMonth, [monthRef]: 'paid' },
        paymentsByMonth: { ...recurring.paymentsByMonth, [monthRef]: payment.transactionId },
        paidOnByMonth: { ...recurring.paidOnByMonth, [monthRef]: paidOn },
        paidAmountByMonth: {
            ...recurring.paidAmountByMonth,
            [monthRef]: paidAmount(payment.amount)
        }
    };
}
export function markScheduled(recurring, monthRef) {
    if (recurring.statusByMonth[monthRef] === undefined &&
        recurring.paymentsByMonth?.[monthRef] === undefined &&
        recurring.paidOnByMonth?.[monthRef] === undefined &&
        recurring.paidAmountByMonth?.[monthRef] === undefined) {
        return recurring;
    }
    const statusByMonth = { ...recurring.statusByMonth };
    delete statusByMonth[monthRef];
    const paymentsByMonth = { ...recurring.paymentsByMonth };
    delete paymentsByMonth[monthRef];
    const next = { ...recurring, statusByMonth, paymentsByMonth };
    const paidOn = withoutEntry(recurring.paidOnByMonth, monthRef);
    if (paidOn)
        next.paidOnByMonth = paidOn;
    else
        delete next.paidOnByMonth;
    const paidAmount = withoutEntry(recurring.paidAmountByMonth, monthRef);
    if (paidAmount)
        next.paidAmountByMonth = paidAmount;
    else
        delete next.paidAmountByMonth;
    return next;
}
export { dayExistsInMonth, occurrenceDate, appliesInMonth } from './occurrence';
export function pendingInMonth(recurrings, monthRef) {
    return recurrings.filter((r) => r.active && appliesInMonth(r, monthRef) && statusInMonth(r, monthRef) === 'scheduled');
}
export function unlinkPayment(recurrings, transactionId) {
    let changed = false;
    const updated = recurrings.map((recurring) => {
        const months = Object.entries(recurring.paymentsByMonth ?? {})
            .filter(([, id]) => id === transactionId)
            .map(([month]) => month);
        if (months.length === 0)
            return recurring;
        changed = true;
        return months.reduce((current, month) => markScheduled(current, month), recurring);
    });
    return changed ? updated : recurrings;
}
/**
 * Mês já `paid` sem ponteiro ganha o id quando existe exatamente uma linha
 * compatível. Zero ou mais de um candidato deixa o mês sem ponteiro.
 */
export function linkUniquePayments(recurrings, transactions) {
    const used = new Set();
    for (const recurring of recurrings) {
        for (const id of Object.values(recurring.paymentsByMonth ?? {}))
            used.add(id);
    }
    return recurrings.map((recurring) => {
        const paymentsByMonth = { ...(recurring.paymentsByMonth ?? {}) };
        let changed = false;
        for (const [monthRef, status] of Object.entries(recurring.statusByMonth)) {
            if (status !== 'paid' || paymentsByMonth[monthRef])
                continue;
            const candidates = transactions.filter((t) => {
                if (used.has(t.id))
                    return false;
                if (t.date.slice(0, 7) !== monthRef)
                    return false;
                if (t.amount !== recurring.expectedAmount)
                    return false;
                if (t.category !== recurring.category)
                    return false;
                if (recurring.cardId) {
                    return t.type === 'card-expense' && t.cardId === recurring.cardId;
                }
                if (recurring.type === 'income') {
                    return t.type === 'income' && t.accountId === recurring.accountId;
                }
                return ((t.type === 'expense' || t.type === 'invoice-payment') && t.accountId === recurring.accountId);
            });
            if (candidates.length !== 1)
                continue;
            paymentsByMonth[monthRef] = candidates[0].id;
            used.add(candidates[0].id);
            changed = true;
        }
        if (!changed)
            return recurring;
        return { ...recurring, paymentsByMonth };
    });
}
//# sourceMappingURL=recurring.js.map