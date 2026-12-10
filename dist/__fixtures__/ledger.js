import { recordEntry } from '../ledger/domain/record-entry';
export const CHECKING_A = 'acc_a';
export const CHECKING_B = 'acc_b';
export const CARD = 'card_x';
export const accounts = [
    {
        id: CHECKING_A,
        type: 'checking',
        name: 'Conta A',
        description: '',
        openingBalance: 100000,
        active: true,
        createdAt: '2026-02-01T09:00:00.000Z'
    },
    {
        id: CHECKING_B,
        type: 'checking',
        name: 'Conta B',
        description: '',
        openingBalance: 50000,
        active: true,
        createdAt: '2026-02-01T09:01:00.000Z'
    }
];
/** Entrada, saída, transferência entre A e B e compra no cartão, nesta ordem. */
export const transactions = [
    recordEntry({
        id: 't1',
        createdAt: '2026-03-01T12:00:00.000Z',
        date: '2026-03-01',
        description: 'Salário',
        type: 'income',
        amount: 250000,
        category: 'salary',
        accountId: CHECKING_A
    }),
    recordEntry({
        id: 't2',
        createdAt: '2026-03-02T12:00:00.000Z',
        date: '2026-03-02',
        description: 'Mercado',
        type: 'expense',
        amount: 40000,
        category: 'groceries',
        accountId: CHECKING_A
    }),
    recordEntry({
        id: 't3',
        createdAt: '2026-03-03T12:00:00.000Z',
        date: '2026-03-03',
        description: 'Reserva do mês',
        type: 'transfer',
        amount: 100000,
        category: 'transfer',
        accountId: CHECKING_A,
        destinationAccountId: CHECKING_B
    }),
    recordEntry({
        id: 't4',
        createdAt: '2026-03-04T12:00:00.000Z',
        date: '2026-03-04',
        description: 'Farmácia no cartão',
        type: 'card-expense',
        amount: 30000,
        category: 'pharmacy',
        accountId: CARD,
        cardId: CARD
    }),
    recordEntry({
        id: 't5',
        createdAt: '2026-03-05T12:00:00.000Z',
        date: '2026-03-05',
        description: 'Conta de luz',
        type: 'expense',
        amount: 25000,
        category: 'utilities',
        accountId: CHECKING_B
    }),
    recordEntry({
        id: 't6',
        createdAt: '2026-03-06T12:00:00.000Z',
        date: '2026-03-06',
        description: 'Pix recebido',
        type: 'income',
        amount: 5000,
        category: 'freelance',
        accountId: CHECKING_B
    })
];
export const transactionsById = Object.fromEntries(transactions.map((transaction) => [transaction.id, transaction]));
/**
 * Oráculo dos saldos de caixa depois de cada lançamento, segundo a regra atual
 * de `calculateBalances`: abertura, ordem por data e `createdAt`, e
 * `card-expense` sem efeito em conta bancária.
 */
export const expectedBalancesAfter = {
    t1: { [CHECKING_A]: 350000, [CHECKING_B]: 50000 },
    t2: { [CHECKING_A]: 310000, [CHECKING_B]: 50000 },
    t3: { [CHECKING_A]: 210000, [CHECKING_B]: 150000 },
    t4: { [CHECKING_A]: 210000, [CHECKING_B]: 150000 },
    t5: { [CHECKING_A]: 210000, [CHECKING_B]: 125000 },
    t6: { [CHECKING_A]: 210000, [CHECKING_B]: 130000 }
};
/** Data de `today` que enxerga todos os lançamentos da fixture. */
export const TODAY = '2026-03-10';
//# sourceMappingURL=ledger.js.map