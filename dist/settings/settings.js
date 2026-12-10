import { DomainError } from '../ledger/domain/error';
export function validarConfiguracao(settings) {
    const { general, debts, reserve } = settings.split;
    if (general + debts + reserve !== 100) {
        throw new DomainError('settings_sum_invalid');
    }
    return settings;
}
//# sourceMappingURL=settings.js.map