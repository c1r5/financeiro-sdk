import { DomainError } from '../ledger/domain/error';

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

export function validateSettings(settings: Settings): Settings {
	const { general, debts, reserve } = settings.split;
	if (general + debts + reserve !== 100) {
		throw new DomainError('settings_sum_invalid');
	}
	return settings;
}
