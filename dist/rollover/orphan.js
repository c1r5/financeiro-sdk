/**
 * Categorias com envelope configurado que sumiram do catálogo em vigor, por
 * remoção ou renomeação. O envelope continua guardado, mas não participa do
 * `budget show`.
 */
export function orphanRollovers(rollovers, categories) {
    const known = new Set(categories);
    const orphans = new Set();
    for (const rollover of rollovers) {
        if (!known.has(rollover.category))
            orphans.add(rollover.category);
    }
    return [...orphans].sort();
}
//# sourceMappingURL=orphan.js.map