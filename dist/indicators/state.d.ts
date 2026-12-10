export type HealthState = 'green' | 'yellow' | 'red';
export declare function estadoDoUso(usedPercent: number): HealthState;
export declare function estadoDoSaldo(_balanceCents: number): HealthState;
