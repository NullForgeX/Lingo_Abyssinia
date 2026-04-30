import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';

export type MongoTestHarness = {
  stop(): Promise<void>;
  uri: string;
};

type MongoMemoryServerInstance = {
  getUri(otherDbName?: string): string;
  stop(): Promise<unknown>;
};

type MongoMemoryServerModule = {
  MongoMemoryServer: {
    create(options?: unknown): Promise<MongoMemoryServerInstance>;
  };
};

const require = createRequire(import.meta.url);

function buildExternalDatabaseUrl(baseDatabaseUrl: string, databaseName: string) {
  return `${baseDatabaseUrl.replace(/\/$/, '')}/${databaseName}`;
}

function findSystemMongodBinary() {
  if (process.env.MONGOD_SYSTEM_BINARY) {
    return process.env.MONGOD_SYSTEM_BINARY;
  }

  const lookupCommand = process.platform === 'win32' ? 'where' : 'which';

  try {
    const output = execFileSync(lookupCommand, ['mongod'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const [binaryPath] = output
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    return binaryPath;
  } catch {
    return undefined;
  }
}

async function getLoopbackPort() {
  return await new Promise<number>((resolve, reject) => {
    const server = createServer();

    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();

      if (!address || typeof address === 'string') {
        server.close(() => reject(new Error('Failed to resolve a loopback test port.')));
        return;
      }

      const { port } = address;
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(port);
      });
    });
  });
}

async function createMongoMemoryHarness(databaseName: string) {
  const port = await getLoopbackPort();
  const systemBinary = findSystemMongodBinary();
  const { MongoMemoryServer } = await loadMongoMemoryServer();

  const createServerWithConfig = async (systemBinaryPath?: string) =>
    await MongoMemoryServer.create({
      binary: systemBinaryPath ? { systemBinary: systemBinaryPath } : undefined,
      instance: {
        dbName: databaseName,
        ip: '127.0.0.1',
        port,
      },
    });

  let mongoServer: MongoMemoryServerInstance;

  try {
    mongoServer = await createServerWithConfig(systemBinary);
  } catch (error) {
    if (!systemBinary) {
      throw error;
    }

    mongoServer = await createServerWithConfig();
  }

  return {
    stop: async () => {
      await mongoServer.stop();
    },
    uri: mongoServer.getUri(databaseName),
  } satisfies MongoTestHarness;
}

async function loadMongoMemoryServer(): Promise<MongoMemoryServerModule> {
  const resolutionPaths = [
    fileURLToPath(new URL('../../../apps/api', import.meta.url)),
    fileURLToPath(new URL('../../../packages/database', import.meta.url)),
    process.cwd(),
  ];

  try {
    const modulePath = require.resolve('mongodb-memory-server', {
      paths: resolutionPaths,
    });

    return (await import(modulePath)) as MongoMemoryServerModule;
  } catch (error) {
    throw new Error('Unable to resolve mongodb-memory-server for the shared test harness.', {
      cause: error,
    });
  }
}

export async function startMongoTestHarness(databaseName: string): Promise<MongoTestHarness> {
  const baseDatabaseUrl = process.env.TEST_DATABASE_URL_BASE;

  if (baseDatabaseUrl) {
    return {
      stop: async () => {},
      uri: buildExternalDatabaseUrl(baseDatabaseUrl, databaseName),
    };
  }

  return await createMongoMemoryHarness(databaseName);
}
