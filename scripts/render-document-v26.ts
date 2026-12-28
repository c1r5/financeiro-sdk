import { writeFileSync } from 'node:fs';
import { renderDocumentMarkdown } from '../src/document/schema';

writeFileSync(new URL('../docs/document-v26.md', import.meta.url), renderDocumentMarkdown());
