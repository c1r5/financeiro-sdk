import { recordEntry } from '../domain/record-entry';
export async function registerTransaction(repository, clock, ids, input) {
    const transaction = recordEntry({
        ...input,
        id: ids.newId(),
        createdAt: clock.now()
    });
    await repository.insertTransaction(transaction);
    return transaction;
}
//# sourceMappingURL=register-transaction.js.map