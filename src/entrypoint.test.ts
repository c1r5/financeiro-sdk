import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const DIST = join(import.meta.dir, '..', 'dist');

/**
 * A entrada principal não pode carregar runtime, senão o site e um servidor em
 * Node quebram ao importar o SDK. A estratégia SQLite vive na entrada
 * `financeiro-sdk/sqlite`, que é a única autorizada a falar com `bun:sqlite`.
 */
test('a entrada principal do dist não importa runtime', () => {
	const entry = readFileSync(join(DIST, 'index.js'), 'utf8');
	expect(entry).not.toMatch(/(?:from|import)\s*\(?\s*['"](?:bun:|node:)/);

	for (const line of entry.split('\n')) {
		if (!line.startsWith('import ') && !line.startsWith('export ')) continue;
		expect(line.includes('sqlite')).toBe(false);
	}
});

test('a entrada sqlite existe e é a que carrega o driver', () => {
	const entry = readFileSync(join(DIST, 'sqlite.js'), 'utf8');
	expect(entry).toMatch(/['"]\.\/storage\/sqlite\/index['"]/);
	expect(readFileSync(join(DIST, 'storage', 'sqlite', 'bun-driver.js'), 'utf8')).toMatch(
		/'bun:sqlite'/
	);
});
