import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const envFilePath = fileURLToPath(new URL('../../../.env', import.meta.url));
const envLocalFilePath = fileURLToPath(new URL('../../../.env.local', import.meta.url));

let hasLoadedEnvFiles = false;

export function loadApiEnvFiles() {
  if (hasLoadedEnvFiles) {
    return;
  }

  if (existsSync(envFilePath)) {
    process.loadEnvFile(envFilePath);
  }

  if (existsSync(envLocalFilePath)) {
    process.loadEnvFile(envLocalFilePath);
  }

  hasLoadedEnvFiles = true;
}
