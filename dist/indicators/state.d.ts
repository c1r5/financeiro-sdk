export type HealthState = 'green' | 'yellow' | 'red';
export declare function usageState(usedPercent: number): HealthState;
/** Verde acima da margem, amarelo do zero até a margem, vermelho abaixo de zero. */
export declare function balanceState(net: number, margin: number): HealthState;
