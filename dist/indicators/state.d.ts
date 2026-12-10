export type HealthState = 'green' | 'yellow' | 'red';
export declare function usageState(usedPercent: number): HealthState;
