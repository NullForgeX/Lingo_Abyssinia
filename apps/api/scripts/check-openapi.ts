import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { generateOpenApiDocument } from '../src/openapi/document.js';

const outputPath = fileURLToPath(new URL('../openapi/openapi.v1.json', import.meta.url));
const expected = `${JSON.stringify(generateOpenApiDocument(), null, 2)}\n`;

let actual: string;

try {
  actual = await readFile(outputPath, 'utf8');
} catch {
  console.error(`OpenAPI artifact is missing at ${outputPath}. Run "pnpm openapi:generate".`);
  process.exit(1);
}

if (actual !== expected) {
  console.error('OpenAPI artifact is out of date. Run "pnpm openapi:generate" and commit the updated file.');
  process.exit(1);
}
