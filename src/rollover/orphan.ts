/**
 * Categorias com envelope configurado que sumiram do catálogo em vigor, por
 * remoção ou renomeação. O envelope continua guardado, mas não participa do
 * `budget show`.
 */
export function orphanRollovers(
	rollovers: ReadonlyArray<{ category: string }>,
	categories: Iterable<string>
): string[] {
	const known = new Set(categories);
	const orphans = new Set<string>();
	for (const rollover of rollovers) {
		if (!known.has(rollover.category)) orphans.add(rollover.category);
	}
	return [...orphans].sort();
}
