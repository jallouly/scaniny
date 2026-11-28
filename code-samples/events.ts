// In-process event bus pushing order events to SSE subscribers.
// Stored on globalThis so dev hot-reload and route handlers share one instance.
import { EventEmitter } from 'events';

const g = globalThis as unknown as { orderBus?: EventEmitter };

export const orderBus =
  g.orderBus ??
  (() => {
    const bus = new EventEmitter();
    bus.setMaxListeners(100); // one listener per open dashboard/status page
    return bus;
  })();

g.orderBus = orderBus;

export type OrderEvent =
  | { type: 'order:new'; orderId: number }
  | { type: 'order:status'; orderId: number; status: string };

export function emitOrderEvent(e: OrderEvent) {
  orderBus.emit('order', e);
}
