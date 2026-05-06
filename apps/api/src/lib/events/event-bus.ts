import { EventEmitter } from 'events';
import { type AppEventMap, AppEventKeys } from '@lingo/contracts';
import { createLogger } from '@lingo/logger';

const logger = createLogger('api.event_bus');

class TypedEventEmitter extends EventEmitter {
  public emit<K extends keyof AppEventMap>(event: K, payload: AppEventMap[K]): boolean {
    logger.info(`Emitting event: ${event}`, { event, payload });
    return super.emit(event, payload);
  }

  public on<K extends keyof AppEventMap>(
    event: K,
    listener: (payload: AppEventMap[K]) => void | Promise<void>
  ): this {
    return super.on(event, listener);
  }
}

export const eventBus = new TypedEventEmitter();

// Re-export for convenience
export { AppEventKeys };
export type { AppEventMap };
