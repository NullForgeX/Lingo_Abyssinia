import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { generateOpenApiDocument } from '../src/openapi/document.js';

const outputPath = fileURLToPath(new URL('../openapi/openapi.v1.json', import.meta.url));
const serializedDocument = `${JSON.stringify(generateOpenApiDocument(), null, 2)}\n`;

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, serializedDocument, 'utf8');
