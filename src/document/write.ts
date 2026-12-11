import {
	DOCUMENT_SCHEMA,
	type DocumentV19,
	type SchemaField,
	type SchemaNode
} from './schema';
import type { DocumentStore } from './store';

/** Grava o documento v19 com a ordem de chave do esquema, sem espaço extra. */
export async function writeDocument(store: DocumentStore, document: DocumentV19): Promise<void> {
	await store.write(serializeDocument(document));
}

export function serializeDocument(document: DocumentV19): string {
	return JSON.stringify(serializeNode(document, DOCUMENT_SCHEMA));
}

function serializeNode(value: unknown, node: SchemaNode): unknown {
	if (value === undefined) return undefined;
	if (node.kind === 'object') return serializeObject(value, node.fields ?? []);
	if (node.kind === 'array') {
		if (!Array.isArray(value)) return [];
		const items = node.items;
		if (!items) return [];
		return value.map((item) => serializeNode(item, items));
	}
	if (node.kind === 'record') {
		if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
		const keys = sortedRecordKeys(value as Record<string, unknown>);
		const out: Record<string, unknown> = {};
		const values = node.recordValues;
		for (const key of keys) {
			const child = (value as Record<string, unknown>)[key];
			if (child === undefined) continue;
			out[key] = values ? serializeNode(child, values) : child;
		}
		return out;
	}
	return value;
}

function serializeObject(value: unknown, fields: readonly SchemaField[]): Record<string, unknown> {
	const source = typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
	const out: Record<string, unknown> = {};
	for (const field of fields) {
		const child = source[field.name];
		if (child === undefined) continue;
		const serialized = serializeNode(child, field.schema);
		if (serialized === undefined) continue;
		out[field.name] = serialized;
	}
	return out;
}

function sortedRecordKeys(record: Record<string, unknown>): string[] {
	const keys: string[] = [];
	for (const key in record) {
		if (Object.prototype.hasOwnProperty.call(record, key)) keys.push(key);
	}
	keys.sort((left, right) => (left < right ? -1 : left > right ? 1 : 0));
	return keys;
}
