/**
 * Comparação estrutural para fixtures, sem depender de framework de teste.
 * `expectEqual` lança com o caminho do primeiro nível divergente de cada campo.
 */
export declare function expectEqual(actual: unknown, expected: unknown, label: string): void;
