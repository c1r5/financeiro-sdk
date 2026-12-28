import { emptyDocument } from './schema';
/**
 * Fotografia portátil do banco no formato v27. As tabelas ficam com o estado
 * vivo; o documento é o que sai do processo, em arquivo ou `localStorage`, e
 * volta por `importDocument`.
 *
 * A leitura segue a ordem do esquema, para o texto sair igual ao que
 * `serializeDocument` produz.
 */
export async function exportDocument(storage) {
    const base = emptyDocument();
    const [settings, accounts, transactions, cards, recurrings, forecasts, budgets, funds, reserves, networth, networthSnapshots, closes, rollovers, debtPlans, categories] = await Promise.all([
        storage.settings.read(),
        storage.ledger.listAccounts(),
        storage.ledger.listTransactions(),
        storage.cards.list(),
        storage.recurrings.list(),
        storage.forecasts.list(),
        storage.budgets.list(),
        storage.funds.list(),
        storage.reserves.read(),
        storage.networth.list(),
        storage.networthSnapshots.list(),
        storage.closes.list(),
        storage.rollovers.list(),
        storage.debtPlans.list(),
        storage.categories.read()
    ]);
    return {
        version: base.version,
        settings: settings ?? base.settings,
        accounts,
        transactions,
        cards,
        recurrings,
        forecasts,
        budgets,
        funds,
        reserves,
        networth,
        networthSnapshots,
        closes,
        rollovers,
        debtPlans,
        categories
    };
}
//# sourceMappingURL=export.js.map