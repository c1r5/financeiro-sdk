export interface IncomeSplit {
    general: number;
    debts: number;
    reserve: number;
}
export type InstallmentPolicy = 'warn' | 'block';
export interface Settings {
    currency: string;
    split: IncomeSplit;
    safetyMargin: number;
    installments: InstallmentPolicy;
}
export declare function validateSettings(settings: Settings): Settings;
