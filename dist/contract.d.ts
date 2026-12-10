/**
 * Contrato do SDK. `CONTRACT` é a versão inteira do conjunto de exigências e
 * só muda quando um export some ou um comportamento muda. `REQUIREMENTS` é a
 * lista de comportamentos obrigatórios; cada issue que implementa um deles
 * acrescenta o próprio id.
 */
export declare const CONTRACT = 3;
export declare const REQUIREMENTS: readonly ["ledger", "calendar", "errors", "recurring-occurrence", "forecast", "paid-on"];
export type Requirement = (typeof REQUIREMENTS)[number];
export declare function conformance(covered: readonly string[]): {
    ok: boolean;
    missing: string[];
};
