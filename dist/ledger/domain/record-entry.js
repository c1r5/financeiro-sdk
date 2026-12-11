import { assertKnownCategory, CATEGORIES } from '../../categories/catalog';
import { CivilDate } from './civil-date';
import { Money } from './money';
export function recordEntry(params, catalog = CATEGORIES) {
    const transaction = {
        id: params.id,
        date: CivilDate.from(params.date).value,
        description: params.description,
        type: params.type,
        amount: Money.from(params.amount).value,
        category: assertKnownCategory(params.category, catalog),
        accountId: params.accountId,
        createdAt: params.createdAt
    };
    if (params.destinationAccountId !== undefined)
        transaction.destinationAccountId = params.destinationAccountId;
    if (params.cardId !== undefined)
        transaction.cardId = params.cardId;
    if (params.invoiceReference !== undefined)
        transaction.invoiceReference = params.invoiceReference;
    if (params.installment !== undefined)
        transaction.installment = params.installment;
    if (params.installmentGroupId !== undefined) {
        transaction.installmentGroupId = params.installmentGroupId;
    }
    return transaction;
}
//# sourceMappingURL=record-entry.js.map