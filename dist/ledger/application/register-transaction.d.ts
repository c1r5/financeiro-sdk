import type { Category } from '../../categories/catalog';
import { type NewEntry } from '../domain/record-entry';
import type { Transaction } from '../domain/transaction';
import type { IdGenerator } from '../ports/id-generator';
import type { Clock } from '../ports/clock';
import type { LedgerRepository } from '../ports/ledger-repository';
export type TransactionInput = Omit<NewEntry, 'id' | 'createdAt'>;
export declare function registerTransaction(repository: LedgerRepository, clock: Clock, ids: IdGenerator, input: TransactionInput, catalog?: Category[]): Promise<Transaction>;
