import type { Account } from '../ledger/domain/account';
import type { Transaction } from '../ledger/domain/transaction';
import type { Card } from '../card/card';
import type { Recurring } from '../recurring/recurring';
import type { Forecast } from '../forecast/forecast';
import type { CategoryBudget } from '../budget/consumption';
import type { Fund } from '../fund/fund';
import type { RolloverMode, RolloverMonth, RolloverSweep } from '../rollover/balance';
import type { PlannedDebt } from '../debt/plan';
import type { Category } from '../categories/catalog';
import type { Settings } from '../settings/settings';
export declare const DOCUMENT_VERSION = 27;
export declare const DOCUMENT_KEYS: readonly ["version", "settings", "accounts", "transactions", "cards", "recurrings", "forecasts", "budgets", "funds", "reserves", "networth", "networthSnapshots", "closes", "rollovers", "debtPlans", "categories"];
export type DocumentKey = (typeof DOCUMENT_KEYS)[number];
/** Ativo informado à mão. Sem depreciação; a fotografia fica no cliente. */
export interface NetWorthAsset {
    id: string;
    name: string;
    kind: 'cash' | 'investment' | 'property' | 'vehicle' | 'other';
    value: number;
    active: boolean;
    acquiredOn?: string;
    note?: string;
}
export interface NetWorthBreakdownLine {
    id: string;
    name: string;
    amount: number;
    side: 'asset' | 'liability';
    source: 'account' | 'asset' | 'card' | 'debt';
    kind?: NetWorthAsset['kind'];
}
export interface NetWorthSnapshot {
    month: string;
    asOf: string;
    assets: {
        ledger: number;
        manual: number;
        total: number;
    };
    liabilities: {
        cards: number;
        debts: number;
        total: number;
    };
    net: number;
    breakdown: NetWorthBreakdownLine[];
    createdAt: string;
}
export interface CloseWarning {
    code: string;
}
export interface CloseSubtotalRecord {
    planned: number;
    actual: number;
}
export interface CloseSubtotalsRecord {
    cash: CloseSubtotalRecord;
    card: CloseSubtotalRecord;
    total: CloseSubtotalRecord;
}
export interface CloseCategoryRecord {
    category: string;
    planned: number;
    actual: number;
    variance: number;
    varianceBps: number | null;
    status: 'on' | 'under' | 'over';
    plannedSource: 'budget' | 'recurring' | 'forecast' | 'mixed' | 'none';
}
export interface CloseTransactionRecord {
    id: string;
    date: string;
    amount: number;
    description: string;
    source: 'transaction' | 'recurring' | 'forecast';
    category: string;
}
export interface CloseCommitmentRecord {
    id: string;
    date: string;
    amount: number;
    name: string;
    source: 'transaction' | 'recurring' | 'forecast';
    category: string;
}
export interface CloseRecordV26 {
    month: string;
    cycle: {
        start: string;
        end: string;
    };
    basis: string;
    planned: number;
    actual: number;
    variance: number;
    varianceBps: number | null;
    categories: Array<{
        category: string;
        planned: number;
        actual: number;
        variance: number;
    }>;
    openCommitments: number;
    warnings: CloseWarning[];
    closedAt?: string;
}
/** Fechamento mensal gravado. `closedAt` é carimbo do cliente. */
export interface CloseRecord extends Omit<CloseRecordV26, 'categories'> {
    status: 'provisional' | 'closed';
    categories: CloseCategoryRecord[];
    subtotals: CloseSubtotalsRecord;
    note: string | null;
    transactions?: CloseTransactionRecord[];
    commitments?: CloseCommitmentRecord[];
}
/** Meta de cobertura da reserva, em meses de despesa essencial. */
export interface ReserveTarget {
    targetMonths: number;
    targetDate?: string;
    monthlyContribution?: number;
    updatedAt?: string;
}
/** Envelope persistido de uma categoria. O saldo do mês é derivado. */
export interface StoredRollover {
    category: string;
    mode: RolloverMode;
    baseCeiling: number;
    cap?: number;
    reserveAccountId?: string;
    startMonth: string;
    history: RolloverMonth[];
    sweeps?: RolloverSweep[];
}
export interface DocumentV23 extends Omit<DocumentV24, 'version' | 'debtPlans'> {
    version: 23;
    debtPlans: PlannedDebt[];
    [key: string]: unknown;
}
export interface DocumentV24 extends Omit<DocumentV25, 'version'> {
    version: 24;
}
export interface DocumentV25 extends Omit<DocumentV26, 'version' | 'networthSnapshots'> {
    version: 25;
}
export interface DocumentV26 extends Omit<DocumentV27, 'version' | 'closes'> {
    version: 26;
    closes: CloseRecordV26[];
}
export interface DocumentV27 {
    version: typeof DOCUMENT_VERSION;
    settings: Settings;
    accounts: Account[];
    transactions: Transaction[];
    cards: Card[];
    recurrings: Recurring[];
    forecasts: Forecast[];
    budgets: CategoryBudget[];
    funds: Fund[];
    reserves: ReserveTarget[];
    networth: NetWorthAsset[];
    networthSnapshots: NetWorthSnapshot[];
    closes: CloseRecord[];
    rollovers: StoredRollover[];
    debtPlans: PlannedDebt[];
    categories: Category[];
}
export type SchemaKind = 'number' | 'string' | 'boolean' | 'null' | 'enum' | 'const' | 'object' | 'array' | 'record';
export interface SchemaNode {
    kind: SchemaKind;
    required: boolean;
    domain: string;
    values?: readonly string[];
    constValue?: number;
    fields?: readonly SchemaField[];
    items?: SchemaNode;
    recordValues?: SchemaNode;
}
export interface SchemaField {
    name: string;
    schema: SchemaNode;
}
export declare const DOCUMENT_SCHEMA: SchemaNode;
export declare function emptyDocument(): DocumentV27;
export declare function renderDocumentMarkdown(): string;
export declare function validateDocument(document: DocumentV27): boolean;
