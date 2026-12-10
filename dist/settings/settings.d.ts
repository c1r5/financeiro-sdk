export interface IncomeSplit {
    general: number;
    debts: number;
    reserve: number;
}
export interface Settings {
    currency: string;
    split: IncomeSplit;
    safetyMargin: number;
}
export declare function validateSettings(settings: Settings): Settings;
