/**
 * A sobra de um ciclo fechado que vai para a reserva. O teto do ciclo seguinte
 * já cobre `baseCeiling`, então o valor é o excedente, não o `carryOut` inteiro.
 * Estouro não é varrido.
 */
export declare function sweepAmount(carryOut: number, baseCeiling: number): number;
