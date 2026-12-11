import type { Transaction } from '../ledger/domain/transaction';
import { usageState, type HealthState } from '../indicators/state';
import { usedLimitFor, type Card } from './card';

export interface CardUsage {
	used: number;
	available: number;
	percent: number;
	state: HealthState;
}

/**
 * Limite usado como fração do limite do cartão.
 *
 * `used` é o comprometido inteiro, o mesmo de `generateSummary`: saldos de
 * todas as faturas com lançamento, parcelas futuras incluídas e pagamento já
 * descontado. Não é só a fatura corrente — um parcelamento de doze meses
 * compromete o limite em todos eles, e é isso que o cliente precisa ver.
 *
 * `percent` usa `card.limit` como base e não é arredondado, para que `state`
 * saia de `usageState` sobre o mesmo número devolvido. Cartão sem limite
 * positivo não tem percentual com que comparar: devolve zero.
 */
export function cardUsage(card: Card, transactions: Transaction[]): CardUsage {
	const used = usedLimitFor(card, transactions);
	const percent = card.limit > 0 ? (used / card.limit) * 100 : 0;
	return {
		used,
		available: card.limit - used,
		percent,
		state: usageState(percent)
	};
}
