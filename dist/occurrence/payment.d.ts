/**
 * Dados de um pagamento real: a transação que o registrou, a data efetiva em
 * que o dinheiro saiu (`paidOn`) e o valor pago. `today` vem do host, porque o
 * SDK não tem relógio.
 */
export interface PaymentInput {
    transactionId: string;
    paidOn: string;
    amount: number;
    today: string;
}
/**
 * `paidOn` é a data efetiva do pagamento, não a de vencimento. Precisa ser uma
 * data civil real, não pode estar no futuro em relação a `today` e não pode
 * anteceder `notBefore` (o começo da vigência). Ultrapassar o fim da vigência é
 * permitido: pagamento atrasado existe.
 */
export declare function validPaidOn(paidOn: string, today: string, notBefore: string): string;
/** Valor pago como magnitude, pela mesma regra do `expectedAmount`. */
export declare function paidAmount(amount: number): number;
/**
 * Mapa de ocorrência sem `key`. O mapa que esvazia vira `undefined`, para o
 * shape voltar ao de uma ocorrência nunca paga.
 */
export declare function withoutEntry<T>(map: Record<string, T> | undefined, key: string): Record<string, T> | undefined;
