/**
 * Substitui o conteúdo do banco pelo documento, numa transação. O que estava
 * no banco mas não está no documento some, então o import é uma troca inteira
 * e não uma fusão.
 *
 * Usa só as operações da porta `Storage`, então serve a qualquer estratégia.
 */
export async function importDocument(storage, document) {
    await storage.transaction(async (tx) => {
        await tx.settings.save(document.settings);
        await replaceAccounts(tx, document);
        await replaceTransactions(tx, document);
        await replaceCollection(tx.cards, document.cards);
        await replaceCollection(tx.recurrings, document.recurrings);
        await replaceCollection(tx.forecasts, document.forecasts);
        await replaceKeyed(tx.budgets, document.budgets, (row) => row.category);
        await replaceCollection(tx.funds, document.funds);
        await replaceList(tx.reserves, document.reserves);
        await replaceCollection(tx.networth, document.networth);
        await replaceKeyed(tx.networthSnapshots, document.networthSnapshots, (row) => row.month);
        await replaceKeyed(tx.closes, document.closes, (row) => row.month);
        await replaceKeyed(tx.rollovers, document.rollovers, (row) => row.category);
        await replaceCollection(tx.debtPlans, document.debtPlans);
        await replaceList(tx.categories, document.categories);
    });
}
async function replaceAccounts(storage, document) {
    const incoming = new Set(document.accounts.map((row) => row.id));
    for (const row of await storage.ledger.listAccounts()) {
        if (!incoming.has(row.id))
            await storage.ledger.deleteAccount(row.id);
    }
    for (const row of document.accounts)
        await storage.ledger.saveAccount(row);
}
async function replaceTransactions(storage, document) {
    const existing = await storage.ledger.listTransactions();
    const incoming = new Set(document.transactions.map((row) => row.id));
    for (const row of existing) {
        if (!incoming.has(row.id))
            await storage.ledger.deleteTransaction(row.id);
    }
    const known = new Set(existing.map((row) => row.id));
    for (const row of document.transactions) {
        if (!known.has(row.id))
            await storage.ledger.insertTransaction(row);
    }
}
async function replaceCollection(collection, incoming) {
    const wanted = new Set(incoming.map((row) => row.id));
    for (const row of await collection.list()) {
        if (!wanted.has(row.id))
            await collection.remove(row.id);
    }
    for (const row of incoming)
        await collection.save(row);
}
async function replaceKeyed(collection, incoming, keyOf) {
    const wanted = new Set(incoming.map(keyOf));
    for (const row of await collection.list()) {
        if (!wanted.has(keyOf(row)))
            await collection.remove(keyOf(row));
    }
    for (const row of incoming)
        await collection.save(row);
}
async function replaceList(store, incoming) {
    await store.save(incoming);
}
//# sourceMappingURL=import.js.map