#!/usr/bin/env bun
/**
 * Confere se `dist/` corresponde ao que `src/` produz hoje. Compila em um
 * diretório temporário irmão de `dist/` (mesma profundidade, para os mapas de
 * origem saírem idênticos) e compara arquivo por arquivo. Não escreve em `dist/`.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const ROOT = resolve(import.meta.dir, '..');
const DIST = join(ROOT, 'dist');
const CONFIG = join(ROOT, 'tsconfig.build.json');

function tscCommand(): string[] {
	const local = join(ROOT, 'node_modules', 'typescript', 'bin', 'tsc');
	if (existsSync(local)) return [process.execPath, local];
	return ['tsc'];
}

function files(root: string, dir = root): string[] {
	if (!existsSync(dir)) return [];
	const found: string[] = [];
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) found.push(...files(root, path));
		else if (entry.isFile()) found.push(relative(root, path));
	}
	return found.sort();
}

function build(outDir: string): string | null {
	const [command, ...prefix] = tscCommand();
	const result = spawnSync(command, [...prefix, '-p', CONFIG, '--outDir', outDir], {
		cwd: ROOT,
		encoding: 'utf8'
	});
	if (result.status === 0) return null;
	return `${result.stdout ?? ''}${result.stderr ?? ''}`.trim() || 'sem saída';
}

function compare(produced: string): string[] {
	const committedFiles = files(DIST);
	const producedFiles = files(produced);
	const diffs: string[] = [];

	for (const file of producedFiles) {
		if (!committedFiles.includes(file)) diffs.push(`faltando em dist: ${file}`);
	}
	for (const file of committedFiles) {
		if (!producedFiles.includes(file)) {
			diffs.push(`sobrando em dist: ${file}`);
			continue;
		}
		const committed = readFileSync(join(DIST, file));
		const fresh = readFileSync(join(produced, file));
		if (!committed.equals(fresh)) diffs.push(`conteúdo divergente: ${file}`);
	}

	return diffs;
}

// Diretório irmão de `dist/` mantém os caminhos relativos dos source maps.
const temp = mkdtempSync(join(ROOT, '.check-dist-'));
let exitCode = 0;
try {
	const buildError = build(temp);

	if (buildError !== null) {
		console.error('check:dist: o build de conferência falhou');
		console.error(buildError);
		exitCode = 1;
	} else {
		const diffs = compare(temp);

		if (diffs.length > 0) {
			console.error('check:dist: dist está dessincronizado de src');
			for (const diff of diffs) console.error(`  ${diff}`);
			console.error('Rode `bun run prepare` e commite o dist/.');
			exitCode = 1;
		} else {
			console.log(`check:dist: dist em sincronia (${files(DIST).length} arquivos)`);
		}
	}
} finally {
	rmSync(temp, { recursive: true, force: true });
}

process.exitCode = exitCode;
