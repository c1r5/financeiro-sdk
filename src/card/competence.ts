import { previousMonth } from '../calendar';
import type { Transaction } from '../ledger/domain/transaction';
import { generateInvoice, type Card, type Invoice } from './card';

/**
 * Fatura que vence em `month` (`YYYY-MM`), ou `null` quando nenhuma vence.
 *
 * Não busca fatura de outro mês: mês sem vencimento devolve `null`, mesmo que
 * exista fatura aberta em outro mês. As candidatas são as referências deste
 * mês e do anterior, porque `dueDateFor` desloca o vencimento em um dos dois
 * arranjos de `dueDay`/`closingDay`; as duas nunca vencem no mesmo mês.
 *
 * Referência sem lançamento não é fatura. Sem esse corte, o cartão que fecha
 * dia 28 e vence dia 5 teria uma fatura de dezembro inventada a partir da
 * referência de novembro.
 */
export function invoiceDueInMonth(
	card: Card,
	transactions: Transaction[],
	month: string,
	today: string
): Invoice | null {
	for (const reference of [month, previousMonth(month)]) {
		const hasEntries = transactions.some(
			(t) => t.cardId === card.id && t.invoiceReference === reference
		);
		if (!hasEntries) continue;
		const invoice = generateInvoice(card, transactions, reference, today);
		if (invoice.dueDate.slice(0, 7) === month) return invoice;
	}
	return null;
}
