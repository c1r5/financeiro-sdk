import { avancarMes, dataUtc, diasNoMes, partes } from '../calendar';
import { Money } from '../ledger/domain/money';
import { DomainError } from '../ledger/domain/error';
import { registrarLinha } from '../ledger/domain/record-entry';
export const DESCRICAO_AJUSTE_FATURA_ATUAL = 'Saldo inicial da fatura';
export const DESCRICAO_VALOR_BASE_FATURA = 'Valor base da fatura';
export function criarCartao(input) {
    return {
        id: input.id,
        name: input.name,
        limit: Money.from(input.limit).value,
        closingDay: input.closingDay,
        dueDay: input.dueDay,
        color: input.color,
        active: true,
        createdAt: input.createdAt
    };
}
export function calcularFaturaReferencia(date, card) {
    const { year, month, day } = partes(date);
    const reference = `${year}-${String(month).padStart(2, '0')}`;
    if (day > card.closingDay)
        return avancarMes(reference, 1);
    return reference;
}
export function avancarReferencia(reference, months) {
    return avancarMes(reference, months);
}
export function proximaReferencia(reference) {
    return avancarMes(reference, 1);
}
export function referenciaAtual(card, today) {
    return calcularFaturaReferencia(today, card);
}
export function listarReferencias(today) {
    const currentMonth = today.slice(0, 7);
    const refs = [];
    for (let i = -6; i <= 2; i++)
        refs.push(avancarMes(currentMonth, i));
    return refs;
}
/**
 * Vencimento no mês da referência, ou no seguinte quando o dia de vencimento
 * não passa do fechamento. Dia maior que o mês cai no último dia desse mês.
 */
export function calcularVencimento(card, reference) {
    let target = reference;
    if (card.dueDay <= card.closingDay)
        target = avancarMes(reference, 1);
    const [year, month] = target.split('-').map(Number);
    const day = Math.min(card.dueDay, diasNoMes(year, month));
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
export function registrarGasto(input) {
    return registrarLinha({
        id: input.id,
        createdAt: input.createdAt,
        date: input.date,
        description: input.description,
        type: 'card-expense',
        amount: input.amount,
        category: input.category,
        accountId: input.card.id,
        cardId: input.card.id,
        invoiceReference: calcularFaturaReferencia(input.date, input.card)
    });
}
export function registrarGastoParcelado(input) {
    if (input.ids.length !== input.totalInstallments) {
        throw new DomainError('installment_ids_missing');
    }
    const total = input.totalInstallments;
    const totalAmount = Money.from(input.totalAmount).value;
    const installmentAmount = Math.floor(totalAmount / total);
    const first = calcularFaturaReferencia(input.date, input.card);
    let remaining = totalAmount;
    return input.ids.map((id, index) => {
        const last = index === total - 1;
        const amount = last ? remaining : installmentAmount;
        remaining -= amount;
        const line = registrarLinha({
            id,
            createdAt: input.createdAt,
            date: input.date,
            description: input.description,
            type: 'card-expense',
            amount,
            category: input.category,
            accountId: input.card.id,
            cardId: input.card.id,
            invoiceReference: avancarReferencia(first, index)
        });
        line.installment = { current: index + 1, total };
        line.installmentGroupId = input.groupId;
        return line;
    });
}
export function registrarParcelamentoEmAndamento(input) {
    if (input.ids.length !== input.remainingInstallments) {
        throw new DomainError('installment_ids_missing');
    }
    const totalInstallments = input.totalInstallments ?? input.remainingInstallments;
    const firstInstallment = totalInstallments - input.remainingInstallments + 1;
    const baseReference = input.baseReference ?? referenciaAtual(input.card, input.today);
    return input.ids.map((id, index) => {
        const line = registrarLinha({
            id,
            createdAt: input.createdAt,
            date: input.today,
            description: input.description,
            type: 'card-expense',
            amount: input.installmentAmount,
            category: input.category,
            accountId: input.card.id,
            cardId: input.card.id,
            invoiceReference: avancarReferencia(baseReference, index + 1)
        });
        line.installment = { current: firstInstallment + index, total: totalInstallments };
        line.installmentGroupId = input.groupId;
        return line;
    });
}
export function registrarPagamento(input) {
    return registrarLinha({
        id: input.id,
        createdAt: input.createdAt,
        date: input.date,
        description: `Pgto fatura ${input.card.name} - ${input.invoiceReference}`,
        type: 'invoice-payment',
        amount: input.amount,
        category: 'credit-card',
        accountId: input.accountId,
        cardId: input.card.id,
        invoiceReference: input.invoiceReference
    });
}
export function encontrarValorBase(cardId, transactions, reference) {
    return transactions.find((t) => t.cardId === cardId &&
        t.invoiceReference === reference &&
        t.description === DESCRICAO_VALOR_BASE_FATURA &&
        (t.type === 'card-expense' || t.type === 'invoice-payment'));
}
export function criarValorBase(input) {
    return registrarLinha({
        id: input.id,
        createdAt: input.createdAt,
        date: `${input.reference}-01`,
        description: DESCRICAO_VALOR_BASE_FATURA,
        type: 'card-expense',
        amount: input.amount,
        category: 'credit-card',
        accountId: input.card.id,
        cardId: input.card.id,
        invoiceReference: input.reference
    });
}
export function encontrarAjusteFaturaAtual(card, transactions, today) {
    const reference = referenciaAtual(card, today);
    return transactions.find((t) => t.cardId === card.id &&
        t.invoiceReference === reference &&
        t.type === 'card-expense' &&
        t.description === DESCRICAO_AJUSTE_FATURA_ATUAL);
}
export function criarAjusteFaturaAtual(input) {
    return registrarLinha({
        id: input.id,
        createdAt: input.createdAt,
        date: input.today,
        description: DESCRICAO_AJUSTE_FATURA_ATUAL,
        type: 'card-expense',
        amount: input.amount,
        category: 'credit-card',
        accountId: input.card.id,
        cardId: input.card.id,
        invoiceReference: referenciaAtual(input.card, input.today)
    });
}
/** No dia de fechamento a fatura já está fechada: `hoje >= data de fechamento`. */
export function gerarFatura(card, transactions, reference, today) {
    const expenses = transactions.filter((t) => t.cardId === card.id && t.invoiceReference === reference && t.type === 'card-expense');
    const payments = transactions.filter((t) => t.cardId === card.id &&
        t.invoiceReference === reference &&
        t.type === 'invoice-payment');
    const totalExpenses = expenses.reduce((acc, t) => acc + t.amount, 0);
    const totalPayments = payments.reduce((acc, t) => acc + t.amount, 0);
    const [refYear, refMonth] = reference.split('-').map(Number);
    const closingDate = dataUtc(refYear, refMonth, card.closingDay);
    const base = encontrarValorBase(card.id, transactions, reference);
    const expectedAmount = base
        ? base.type === 'invoice-payment'
            ? -base.amount
            : base.amount
        : undefined;
    return {
        cardId: card.id,
        reference,
        expenses,
        payments,
        totalExpenses,
        totalPayments,
        balance: totalExpenses - totalPayments,
        closed: today >= closingDate,
        dueDate: calcularVencimento(card, reference),
        expectedAmount
    };
}
export function gerarResumo(card, transactions, today) {
    const cardTransactions = transactions.filter((t) => t.cardId === card.id);
    const currentRef = referenciaAtual(card, today);
    const references = [
        ...new Set(cardTransactions.map((t) => t.invoiceReference).filter((ref) => Boolean(ref)))
    ];
    if (!references.includes(currentRef))
        references.push(currentRef);
    references.sort();
    const invoices = references.map((ref) => gerarFatura(card, transactions, ref, today));
    const currentInvoice = invoices.find((f) => f.reference === currentRef) ?? gerarFatura(card, transactions, currentRef, today);
    const usedLimit = Math.max(0, invoices.reduce((acc, f) => acc + f.balance, 0));
    return {
        card,
        usedLimit,
        availableLimit: card.limit - usedLimit,
        currentInvoice,
        invoices
    };
}
//# sourceMappingURL=card.js.map