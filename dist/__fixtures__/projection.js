import { createCard, registerPurchase } from '../card/card';
import { recordEntry } from '../ledger/domain/record-entry';
import { createRecurring } from '../recurring/recurring';
/**
 * Cenário de projeção com fatura, recorrência e previsão no mesmo dia, saldo
 * negativo no meio do horizonte e ocorrências fora de vigência que não entram
 * na série.
 */
const CREATED_AT = '2026-03-01T12:00:00.000Z';
export const CHECKING_ACCOUNT_ID = 'acc_checking';
export const SAVINGS_ACCOUNT_ID = 'acc_savings';
export const CARD_ID = 'card_nubank';
export const LATE_CARD_ID = 'card_late';
export const projectionAccounts = [
    {
        id: CHECKING_ACCOUNT_ID,
        type: 'checking',
        name: 'Conta corrente',
        description: '',
        openingBalance: 0,
        active: true,
        createdAt: CREATED_AT
    },
    {
        id: SAVINGS_ACCOUNT_ID,
        type: 'savings',
        name: 'Reserva',
        description: '',
        openingBalance: 0,
        active: true,
        createdAt: CREATED_AT
    }
];
/** Fecha dia 20 e vence dia 25: a fatura de março cai dentro do horizonte. */
export const projectionCard = createCard({
    id: CARD_ID,
    createdAt: CREATED_AT,
    name: 'Nubank',
    limit: 500000,
    closingDay: 20,
    dueDay: 25,
    color: '#3B82F6'
});
/** Fecha dia 28 e vence dia 5: a fatura de março vence em abril. */
export const lateCard = createCard({
    id: LATE_CARD_ID,
    createdAt: CREATED_AT,
    name: 'Cartão 28/5',
    limit: 500000,
    closingDay: 28,
    dueDay: 5,
    color: '#111111'
});
export const internet = createRecurring({
    id: 'rec_internet',
    createdAt: CREATED_AT,
    name: 'Internet',
    category: 'utilities',
    type: 'expense',
    expectedAmount: 10000,
    dueDay: 12,
    startsOn: '2026-01-01',
    accountId: CHECKING_ACCOUNT_ID
});
export const rent = createRecurring({
    id: 'rec_aluguel',
    createdAt: CREATED_AT,
    name: 'Aluguel',
    category: 'housing',
    type: 'expense',
    expectedAmount: 30000,
    dueDay: 25,
    startsOn: '2026-01-01',
    accountId: CHECKING_ACCOUNT_ID
});
/** Venceu em fevereiro; o dia 18 de março está no horizonte e fora da vigência. */
export const expiredGym = createRecurring({
    id: 'rec_academia',
    createdAt: CREATED_AT,
    name: 'Academia',
    category: 'health',
    type: 'expense',
    expectedAmount: 9000,
    dueDay: 18,
    startsOn: '2026-01-01',
    endsOn: '2026-02-28',
    accountId: CHECKING_ACCOUNT_ID
});
/** Só começa em 20 de março; o dia 15 de março está no horizonte e antes do início. */
export const futureSubscription = createRecurring({
    id: 'rec_assinatura',
    createdAt: CREATED_AT,
    name: 'Assinatura',
    category: 'subscriptions',
    type: 'expense',
    expectedAmount: 6000,
    dueDay: 15,
    startsOn: '2026-03-20',
    accountId: CHECKING_ACCOUNT_ID
});
/** Conta poupança: não entra na projeção de caixa. */
export const savingsGoal = createRecurring({
    id: 'rec_objetivo',
    createdAt: CREATED_AT,
    name: 'Objetivo',
    category: 'savings',
    type: 'expense',
    expectedAmount: 9000,
    dueDay: 12,
    startsOn: '2026-01-01',
    accountId: SAVINGS_ACCOUNT_ID
});
export const repair = {
    id: 'fc_conserto',
    name: 'Conserto',
    amount: 7000,
    type: 'expense',
    frequency: 'once',
    date: '2026-03-12'
};
export const healthPlan = {
    id: 'fc_plano',
    name: 'Plano de saúde',
    amount: 5000,
    type: 'expense',
    frequency: 'monthly',
    date: '2026-01-25'
};
export const cardPurchase = registerPurchase({
    id: 'txn_mercado_cartao',
    createdAt: CREATED_AT,
    card: projectionCard,
    date: '2026-03-05',
    description: 'Mercado no cartão',
    amount: 40000,
    category: 'groceries'
});
export const freelanceIncome = recordEntry({
    id: 'txn_freela',
    createdAt: CREATED_AT,
    date: '2026-03-12',
    description: 'Freelance',
    type: 'income',
    amount: 20000,
    category: 'freelance',
    accountId: CHECKING_ACCOUNT_ID
});
export const salaryIncome = recordEntry({
    id: 'txn_salario',
    createdAt: CREATED_AT,
    date: '2026-03-30',
    description: 'Salário',
    type: 'income',
    amount: 60000,
    category: 'salary',
    accountId: CHECKING_ACCOUNT_ID
});
/** Saída da conta poupança: fora do caixa projetado. */
export const savingsTransfer = recordEntry({
    id: 'txn_reserva',
    createdAt: CREATED_AT,
    date: '2026-03-12',
    description: 'Guardar',
    type: 'expense',
    amount: 50000,
    category: 'savings',
    accountId: SAVINGS_ACCOUNT_ID
});
export const projectionRecurrings = [
    internet,
    rent,
    expiredGym,
    futureSubscription,
    savingsGoal
];
export const projectionForecasts = [repair, healthPlan];
export const projectionTransactions = [
    cardPurchase,
    freelanceIncome,
    salaryIncome,
    savingsTransfer
];
export const projectionStartsOn = '2026-03-10';
export const projectionHorizonDays = 20;
export const projectionParams = {
    currentBalance: 50000,
    transactions: projectionTransactions,
    accounts: projectionAccounts,
    startsOn: projectionStartsOn,
    horizonDays: projectionHorizonDays,
    recurrings: projectionRecurrings,
    cards: [projectionCard],
    forecasts: projectionForecasts
};
/**
 * Oráculo dos dias do cenário acima. Dia sem evento continua na série com o
 * saldo anterior; só estes carregam lançamento.
 */
export const expectedProjectionDays = {
    '2026-03-10': { projectedBalance: 50000, events: [] },
    '2026-03-12': { projectedBalance: 53000, events: ['Internet', 'Freelance', 'Conserto'] },
    '2026-03-15': { projectedBalance: 53000, events: [] },
    '2026-03-18': { projectedBalance: 53000, events: [] },
    '2026-03-25': { projectedBalance: -22000, events: ['Aluguel', 'Plano de saúde', 'Fatura Nubank'] },
    '2026-03-30': { projectedBalance: 38000, events: ['Salário'] }
};
/** Data e valor do ponto mais baixo do horizonte: o saldo fica negativo no meio. */
export const projectionLowestDay = { date: '2026-03-25', projectedBalance: -22000 };
/** Dias com evento no horizonte de 20 dias. */
export const expectedDaysWithEvents = ['2026-03-12', '2026-03-25', '2026-03-30'];
/**
 * Cartão que fecha dia 28 e vence dia 5: a fatura de março vence em 5 de abril,
 * um mês depois da referência. Uma competência que devolvesse `null` para o mês
 * do vencimento perderia o evento e subiria o saldo.
 */
export const lateCardPurchase = registerPurchase({
    id: 'txn_compra_marco',
    createdAt: CREATED_AT,
    card: lateCard,
    date: '2026-03-10',
    description: 'Compra de março',
    amount: 40000,
    category: 'leisure'
});
/** Fatura de janeiro, vencida em 5 de fevereiro: entra no primeiro dia da janela. */
export const lateCardOverduePurchase = registerPurchase({
    id: 'txn_compra_janeiro',
    createdAt: CREATED_AT,
    card: lateCard,
    date: '2026-01-10',
    description: 'Compra de janeiro',
    amount: 40000,
    category: 'leisure'
});
export const lateCardParams = {
    currentBalance: 30000,
    transactions: [lateCardPurchase, lateCardOverduePurchase],
    accounts: projectionAccounts,
    startsOn: '2026-03-25',
    horizonDays: 15,
    cards: [lateCard]
};
/** A vencida desloca para o início da janela; a de março vence em abril. */
export const expectedLateCardDays = {
    '2026-03-25': { projectedBalance: -10000, events: ['Fatura Cartão 28/5'] },
    '2026-04-05': { projectedBalance: -50000, events: ['Fatura Cartão 28/5'] }
};
//# sourceMappingURL=projection.js.map