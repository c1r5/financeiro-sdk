import { CivilDate } from '../ledger/domain/civil-date';
import { DomainError } from '../ledger/domain/error';
import { Money } from '../ledger/domain/money';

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
export function validPaidOn(paidOn: string, today: string, notBefore: string): string {
	if (!CivilDate.isValid(paidOn)) throw new DomainError('invalid_civil_date');
	const paid = CivilDate.from(paidOn);
	if (!paid.notAfter(CivilDate.from(today))) throw new DomainError('invalid_civil_date');
	if (paid.value < notBefore) throw new DomainError('invalid_civil_date');
	return paid.value;
}

/** Valor pago como magnitude, pela mesma regra do `expectedAmount`. */
export function paidAmount(amount: number): number {
	return Money.from(amount).value;
}

/**
 * Mapa de ocorrência sem `key`. O mapa que esvazia vira `undefined`, para o
 * shape voltar ao de uma ocorrência nunca paga.
 */
export function withoutEntry<T>(
	map: Record<string, T> | undefined,
	key: string
): Record<string, T> | undefined {
	if (!map) return undefined;
	const next = { ...map };
	delete next[key];
	return Object.keys(next).length > 0 ? next : undefined;
}
