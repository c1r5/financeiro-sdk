import { registrarLinha } from '../domain/record-entry';
export async function registrarTransacao(repository, clock, ids, input) {
    const transaction = registrarLinha({
        ...input,
        id: ids.novoId(),
        createdAt: clock.agora()
    });
    await repository.incluirTransacao(transaction);
    return transaction;
}
//# sourceMappingURL=register-transaction.js.map