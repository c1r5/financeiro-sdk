import { DomainError } from '../ledger/domain/error';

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

export function validarConfiguracao(settings: Settings): Settings {
	const { general, debts, reserve } = settings.split;
	if (general + debts + reserve !== 100) {
		throw new DomainError('settings_sum_invalid');
	}
	return settings;
}
