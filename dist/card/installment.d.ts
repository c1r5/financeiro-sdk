import type { Transaction } from '../ledger/domain/transaction';
/**
 * Impacto do parcelamento num ciclo: quanto das parcelas cai na competência do
 * ciclo e quanto isso custa por dia restante.
 *
 * O recorte é por `invoiceReference` dentro dos meses do ciclo, nunca por
 * `date`. Todas as parcelas de `registerInstallmentPurchase` copiam a data da
 * compra e só a referência as distribui pelos meses, então cortar por data
 * jogaria as doze parcelas de uma compra num ciclo só. A referência também é a
 * régua da faixa com base `cash+card`, que soma a compra do cartão pela
 * competência do ciclo e não pelo pagamento da fatura: as duas contas precisam
 * do mesmo recorte para não divergirem.
 *
 * A janela é a dos meses que o ciclo atravessa, porque o cartão não entra no
 * input. Sem `closingDay` não há como converter data em referência nem montar a
 * janela de `billingDays`; o chamador entrega as linhas e o ciclo. Ciclo dentro
 * de um mês conta uma referência; ciclo a cavalo entre dois meses conta as
 * duas.
 *
 * Só entra `card-expense` com referência. `invoice-payment` quita a fatura e
 * não é parcela; `income`, `expense` e `transfer` não são cartão. Linha sem
 * `invoiceReference` fica de fora: derivar a referência da data inventaria uma
 * competência que o lançamento não declara.
 *
 * `days` conta o próprio dia, então o último dia do ciclo resta 1 e o custo
 * diário é o total. Depois do fim do ciclo restam 0 dias e o custo diário zera,
 * como `daysUntil` devolve 0 quando o limite já passou. Antes do início resta o
 * ciclo inteiro. `total` e `byReference` descrevem o ciclo e não dependem de
 * `asOf`.
 */
export declare function installmentImpact(input: {
    installments: Transaction[];
    cycle: {
        start: string;
        end: string;
    };
    asOf: string;
}): {
    total: number;
    byReference: Array<{
        reference: string;
        amount: number;
    }>;
    dailyCost: number;
    days: number;
};
