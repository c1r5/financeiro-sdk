import { registrarLinha } from '../ledger/domain/record-entry';
export function poupancasVinculadas(accounts, checkingId) {
    return accounts.filter((account) => account.active && account.type === 'savings' && account.linkedAccountId === checkingId);
}
export function poupancaDoProposito(accounts, checkingId, purpose) {
    return poupancasVinculadas(accounts, checkingId).find((account) => account.category === purpose);
}
export function abrirConta(input) {
    const account = {
        id: input.id,
        type: input.type,
        name: input.name,
        description: input.description,
        openingBalance: 0,
        active: true,
        createdAt: input.createdAt
    };
    if (input.type === 'savings' && input.linkedAccountId) {
        account.linkedAccountId = input.linkedAccountId;
    }
    if (input.type === 'savings' && input.category)
        account.category = input.category;
    if (input.openingBalance <= 0 || !input.entryId) {
        return { account };
    }
    if (input.linkedAccountId && input.type === 'savings') {
        return {
            account,
            entry: registrarLinha({
                id: input.entryId,
                createdAt: input.createdAt,
                date: input.today,
                description: `Depósito inicial de ${input.name}`,
                type: 'transfer',
                amount: input.openingBalance,
                category: 'investment',
                accountId: input.linkedAccountId,
                destinationAccountId: input.id
            })
        };
    }
    return {
        account,
        entry: registrarLinha({
            id: input.entryId,
            createdAt: input.createdAt,
            date: input.today,
            description: `Saldo inicial de ${input.name}`,
            type: 'income',
            amount: input.openingBalance,
            category: 'other',
            accountId: input.id
        })
    };
}
//# sourceMappingURL=account.js.map