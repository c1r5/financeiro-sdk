import { sqliteBudgets, sqliteCards, sqliteCategories, sqliteCloses, sqliteDebtPlans, sqliteForecasts, sqliteFunds, sqliteNetWorth, sqliteNetWorthSnapshots, sqliteRecurrings, sqliteReserves, sqliteRollovers } from './aggregates';
import { sqliteIdempotency, sqliteLedger, sqliteSettings } from './core';
/**
 * Monta a porta `Storage` sobre o driver já migrado. A transação da porta é
 * assíncrona porque `work` é; o driver é síncrono, então a transação aberta
 * permanece no mesmo processo até o `COMMIT`.
 */
export function createStorage(db) {
    let depth = 0;
    const storage = {
        ledger: sqliteLedger(db),
        settings: sqliteSettings(db),
        cards: sqliteCards(db),
        recurrings: sqliteRecurrings(db),
        forecasts: sqliteForecasts(db),
        budgets: sqliteBudgets(db),
        funds: sqliteFunds(db),
        reserves: sqliteReserves(db),
        networth: sqliteNetWorth(db),
        networthSnapshots: sqliteNetWorthSnapshots(db),
        closes: sqliteCloses(db),
        rollovers: sqliteRollovers(db),
        debtPlans: sqliteDebtPlans(db),
        categories: sqliteCategories(db),
        idempotency: sqliteIdempotency(db),
        transaction: async (work) => {
            if (depth > 0)
                return work(storage);
            db.exec('BEGIN');
            depth += 1;
            try {
                const result = await work(storage);
                db.exec('COMMIT');
                return result;
            }
            catch (error) {
                db.exec('ROLLBACK');
                throw error;
            }
            finally {
                depth -= 1;
            }
        },
        close: async () => {
            db.close();
        }
    };
    return storage;
}
//# sourceMappingURL=storage.js.map