import type { CoverageInput, CoverageStatus } from '../../reserve/coverage';
import type { CategoryAverage, EssentialMonthlyInput } from '../../reserve/essential';
export interface EssentialScenario extends EssentialMonthlyInput {
    name: string;
    /** Oráculo do cenário, escrito a partir da issue, não calculado pelo código. */
    expected: {
        essentialMonthly: number;
        perCategory: CategoryAverage[];
        cycles: string[];
    };
}
/** Três ciclos fechados com essencial 230000, 240000 e 250000. */
export declare const threeCycles: EssentialScenario;
export declare const recurringPayment: EssentialScenario;
export declare const cardBasis: EssentialScenario;
export declare const cashBasis: EssentialScenario;
export declare const essentialScenarios: EssentialScenario[];
export interface CoverageCase {
    label: string;
    input: CoverageInput;
    expected: {
        months: number | null;
        percentOfTarget: number | null;
        gap: number | null;
        status: CoverageStatus;
    };
}
/** Tabela de cobertura da issue, com a base de 240000 dos três ciclos. */
export declare const coverageTable: CoverageCase[];
/** Sem base essencial não existe razão nem gap. */
export declare const noBasisInput: CoverageInput;
