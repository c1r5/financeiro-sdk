/**
 * Contrato do SDK. `CONTRACT` é a versão inteira do conjunto de exigências e
 * só muda quando um export some ou um comportamento muda. `REQUIREMENTS` é a
 * lista de comportamentos obrigatórios; cada issue que implementa um deles
 * acrescenta o próprio id.
 */
export declare const CONTRACT = 14;
export declare const REQUIREMENTS: readonly ["ledger", "calendar", "errors", "cycle", "band", "budget", "rollover", "balance-after", "card-competence", "card-installment", "recurring-occurrence", "forecast", "projection", "debt-plan", "limit", "week", "fund", "reserve", "categories", "paid-on", "recurring-edit", "networth", "networth-snapshots", "runway", "close", "document", "storage", "fund-cli", "debt-plan-cli", "reserve-cli"];
export type Requirement = (typeof REQUIREMENTS)[number];
export declare function conformance(covered: readonly string[]): {
    ok: boolean;
    missing: string[];
};
