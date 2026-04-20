import mongoose from 'mongoose';

const stateLabel: Record<number, string> = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
  99: 'uninitialized',
};

export async function connectDatabase(databaseUrl: string) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  await mongoose.connect(databaseUrl, {
    autoIndex: false,
  });

  return mongoose.connection;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState === 0) {
    return;
  }

  await mongoose.disconnect();
}

export function getDatabaseStatus() {
  return {
    readyState: mongoose.connection.readyState,
    state: stateLabel[mongoose.connection.readyState] ?? stateLabel[99],
  };
}

