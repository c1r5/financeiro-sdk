export type HealthState = 'green' | 'yellow' | 'red';
export declare function usageState(usedPercent: number): HealthState;
export declare function balanceState(_balanceCents: number): HealthState;
