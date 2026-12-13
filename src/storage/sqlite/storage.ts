import type { Collection, KeyedCollection, ListStore, Storage } from '../ports';
import type { SqliteDriver } from './driver';
import { sqliteIdempotency, sqliteLedger, sqliteSettings } from './core';
import { StorageError } from './schema';

/**
 * Monta a porta `Storage` sobre o driver já migrado. A transação da porta é
 * assíncrona porque `work` é; o driver é síncrono, então a transação aberta
 * permanece no mesmo processo até o `COMMIT`.
 */
export function createStorage(db: SqliteDriver): Storage {
	let depth = 0;

	const storage: Storage = {
		ledger: sqliteLedger(db),
		settings: sqliteSettings(db),
		cards: missingCollection('cards'),
		recurrings: missingCollection('recurrings'),
		forecasts: missingCollection('forecasts'),
		budgets: missingKeyed('budgets'),
		funds: missingCollection('funds'),
		reserves: missingList('reserves'),
		networth: missingCollection('networth'),
		closes: missingKeyed('closes'),
		rollovers: missingKeyed('rollovers'),
		debtPlans: missingCollection('debtPlans'),
		categories: missingList('categories'),
		idempotency: sqliteIdempotency(db),
		transaction: async (work) => {
			if (depth > 0) return work(storage);
			db.exec('BEGIN');
			depth += 1;
			try {
				const result = await work(storage);
				db.exec('COMMIT');
				return result;
			} catch (error) {
				db.exec('ROLLBACK');
				throw error;
			} finally {
				depth -= 1;
			}
		},
		close: async () => {
			db.close();
		}
	};
	return storage;
}

function unavailable(aggregate: string): never {
	throw new StorageError('storage_not_implemented', aggregate);
}

function missingCollection<T extends { id: string }>(name: string): Collection<T> {
	return {
		list: async () => unavailable(name),
		find: async () => unavailable(name),
		save: async () => unavailable(name),
		remove: async () => unavailable(name)
	};
}

function missingKeyed<T>(name: string): KeyedCollection<T> {
	return {
		list: async () => unavailable(name),
		find: async () => unavailable(name),
		save: async () => unavailable(name),
		remove: async () => unavailable(name)
	};
}

function missingList<T>(name: string): ListStore<T> {
	return {
		read: async () => unavailable(name),
		save: async () => unavailable(name)
	};
}
