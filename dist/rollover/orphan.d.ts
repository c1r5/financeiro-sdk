/**
 * Categorias com envelope configurado que sumiram do catálogo em vigor, por
 * remoção ou renomeação. O envelope continua guardado, mas não participa do
 * `budget show`.
 */
export declare function orphanRollovers(rollovers: ReadonlyArray<{
    category: string;
}>, categories: Iterable<string>): string[];
