import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const SRC_DIR = import.meta.dir;

/** Arquivos que podem construir `Date` porque são o único relógio civil do SDK. */
const DATE_ALLOWED = new Set(['calendar.ts', join('ledger', 'domain', 'civil-date.ts')]);

/** Fixture de teste que compara valores e precisa lançar erro genérico. */
const THROW_ALLOWED = new Set([join('__fixtures__', 'expect.ts')]);

interface Rule {
	label: string;
	pattern: RegExp;
	/** Caminhos relativos à raiz de `src`, com separador de plataforma. */
	allowed?: Set<string>;
}

const RULES: Rule[] = [
	{ label: 'Date.now', pattern: /\bDate\.now\b/ },
	{ label: 'Math.random', pattern: /\bMath\.random\b/ },
	{ label: 'process.', pattern: /\bprocess\./ },
	{ label: 'new Date(', pattern: /\bnew Date\s*\(/, allowed: DATE_ALLOWED },
	{ label: 'throw new Error', pattern: /\bthrow new Error\b/, allowed: THROW_ALLOWED },
	{ label: "import de 'node:'", pattern: /(?:from|import)\s*\(?\s*['"]node:/ },
	{ label: "import de 'bun:'", pattern: /(?:from|import)\s*\(?\s*['"]bun:/ }
];

function sources(dir: string): string[] {
	const found: string[] = [];
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) found.push(...sources(path));
		else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts')) found.push(path);
	}
	return found.sort();
}

test('o SDK é puro: sem relógio, sem sorte, sem runtime e sem data fora do calendário', () => {
	const violations: string[] = [];

	for (const path of sources(SRC_DIR)) {
		const file = relative(SRC_DIR, path);
		const lines = readFileSync(path, 'utf8').split('\n');
		for (const [index, line] of lines.entries()) {
			for (const rule of RULES) {
				if (rule.allowed?.has(file)) continue;
				if (!rule.pattern.test(line)) continue;
				violations.push(`${file}:${index + 1}: ${rule.label} em \`${line.trim()}\``);
			}
		}
	}

	expect(violations).toEqual([]);
});

describe('a guarda de pureza reconhece violações', () => {
	const check = (file: string, line: string): string[] =>
		RULES.filter((rule) => !rule.allowed?.has(file) && rule.pattern.test(line)).map(
			(rule) => rule.label
		);

	test('detecta relógio, sorte e runtime', () => {
		expect(check('ledger/domain/money.ts', 'const now = Date.now();')).toEqual(['Date.now']);
		expect(check('projection/projection.ts', 'const roll = Math.random();')).toEqual([
			'Math.random'
		]);
		expect(check('ledger/ports/clock.ts', 'process.env.HOME')).toEqual(['process.']);
	});

	test('detecta import de runtime', () => {
		expect(check('index.ts', "import { readFileSync } from 'node:fs';")).toEqual([
			"import de 'node:'"
		]);
		expect(check('index.ts', "import { file } from 'bun:test';")).toEqual(["import de 'bun:'"]);
	});

	test('aceita data civil e recusa data fora dos arquivos permitidos', () => {
		expect(check('calendar.ts', 'new Date(Date.UTC(2026, 0, 1))')).toEqual([]);
		expect(check('ledger/domain/civil-date.ts', 'new Date(Date.UTC(2026, 0, 1))')).toEqual([]);
		expect(check('ledger/domain/sort-entries.ts', 'new Date()')).toEqual(['new Date(']);
	});

	test('recusa throw new Error fora da fixture de comparação', () => {
		expect(check('ledger/domain/record-entry.ts', "throw new Error('x')")).toEqual([
			'throw new Error'
		]);
		expect(check(join('__fixtures__', 'expect.ts'), "throw new Error('x')")).toEqual([]);
	});
});
