import { createRecurring, markPaid } from '../recurring/recurring';
/**
 * Aluguel com dois pagamentos reais, novembro e dezembro, cada um com o valor
 * da época. O reajuste de janeiro não pode reescrever nenhum dos dois.
 */
export const rentPaidTwice = markPaid(markPaid(createRecurring({
    id: 'rec_rent',
    createdAt: '2025-01-05T12:00:00.000Z',
    name: 'Aluguel',
    category: 'housing',
    type: 'expense',
    expectedAmount: 150000,
    dueDay: 10,
    startsOn: '2025-01-01',
    accountId: 'acc_a'
}), '2025-11', {
    transactionId: 'txn_rent_nov',
    paidOn: '2025-11-10',
    amount: 149000,
    today: '2025-11-10'
}), '2025-12', {
    transactionId: 'txn_rent_dec',
    paidOn: '2025-12-10',
    amount: 150000,
    today: '2025-12-10'
});
/** Aluguel vigente em março de 2026, ainda sem pagamento no mês. */
export const rentDueInMarch = createRecurring({
    id: 'rec_march',
    createdAt: '2026-01-05T12:00:00.000Z',
    name: 'Aluguel',
    category: 'housing',
    type: 'expense',
    expectedAmount: 150000,
    dueDay: 15,
    startsOn: '2026-01-01',
    accountId: 'acc_a'
});
/** Mensalidade no dia 31: abril não tem o dia e por isso não tem ocorrência. */
export const subscriptionOnDay31 = createRecurring({
    id: 'rec_day31',
    createdAt: '2026-01-05T12:00:00.000Z',
    name: 'Mensalidade',
    category: 'subscriptions',
    type: 'expense',
    expectedAmount: 5000,
    dueDay: 31,
    startsOn: '2026-01-01',
    accountId: 'acc_a'
});
//# sourceMappingURL=recurring-edit.js.map