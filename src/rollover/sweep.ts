/**
 * A sobra de um ciclo fechado que vai para a reserva pela regra da issue #43.
 * O teto do ciclo seguinte já cobre `baseCeiling`, então o valor é o excedente,
 * não o `carryOut` inteiro. Estouro não é varrido.
 */
export function sweepAmount(carryOut: number, baseCeiling: number): number {
	return Math.max(0, carryOut - baseCeiling);
}

/**
 * Sobra positiva de um ciclo fechado que o `budget sweep` da RFC-009 leva para
 * a conta reserva. O ciclo seguinte perde o `carryOut` inteiro, então o valor é
 * a sobra positiva; estouro não é varrido.
 */
export function rolloverSweepAmount(carryOut: number): number {
	return Math.max(0, carryOut);
}
