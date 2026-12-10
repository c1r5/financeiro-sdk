import { diasNoMes } from '../calendar';
import { Money } from '../ledger/domain/money';
export function criarRecorrente(input) {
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
export function statusNoMes(recurring, monthRef) {
    return recurring.statusByMonth[monthRef] === 'paid' ? 'paid' : 'scheduled';
}
export function marcarComoPaga(recurring, monthRef, transactionId) {
    return {
        ...recurring,
        statusByMonth: { ...recurring.statusByMonth, [monthRef]: 'paid' },
        paymentsByMonth: { ...recurring.paymentsByMonth, [monthRef]: transactionId }
    };
}
export function marcarComoPrevista(recurring, monthRef) {
    const statusByMonth = { ...recurring.statusByMonth };
    delete statusByMonth[monthRef];
    const paymentsByMonth = { ...recurring.paymentsByMonth };
    delete paymentsByMonth[monthRef];
    return { ...recurring, statusByMonth, paymentsByMonth };
}
/** `null` quando o mês não tem o dia (31 em fevereiro). */
export function dataDaOcorrencia(recurring, monthRef) {
    const [year, month] = monthRef.split('-').map(Number);
    if (recurring.dueDay > diasNoMes(year, month))
        return null;
    return `${monthRef}-${String(recurring.dueDay).padStart(2, '0')}`;
}
export function aplicavelNoMes(recurring, monthRef) {
    const date = dataDaOcorrencia(recurring, monthRef);
    if (!date)
        return false;
    if (date < recurring.startsOn)
        return false;
    if (recurring.endsOn && date > recurring.endsOn)
        return false;
    return true;
}
export function listarPendentesNoMes(recurrings, monthRef) {
    return recurrings.filter((r) => r.active && aplicavelNoMes(r, monthRef) && statusNoMes(r, monthRef) === 'scheduled');
}
export function desvincularPagamento(recurrings, transactionId) {
    let changed = false;
    const updated = recurrings.map((recurring) => {
        const months = Object.entries(recurring.paymentsByMonth ?? {})
            .filter(([, id]) => id === transactionId)
            .map(([month]) => month);
        if (months.length === 0)
            return recurring;
        changed = true;
        return months.reduce((current, month) => marcarComoPrevista(current, month), recurring);
    });
    return changed ? updated : recurrings;
}
/**
 * Mês já `paga` sem ponteiro ganha o id quando existe exatamente uma linha
 * compatível. Zero ou mais de um candidato deixa o mês sem ponteiro.
 */
export function vincularPagamentosUnicos(recurrings, transactions) {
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