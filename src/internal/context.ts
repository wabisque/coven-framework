import { AsyncLocalStorage } from 'node:async_hooks';
import { type ServerResponse } from 'node:http';
import type { RequestContext } from '#!';
import { type Request } from '#request';

const storage = new AsyncLocalStorage<RequestContext>();

function getContext(): RequestContext {
  const context = storage.getStore();

  if (!context)
    throw new Error('No request context available.');

  return context;
}

export function getRequest(): Request {
  return getContext().request;
}

export function getTransport(): ServerResponse {
  return getContext().transport;
}

export function runInContext<TCallable extends (...args: any[]) => any = any>(context: RequestContext, callable: TCallable, ...args: Parameters<typeof callable>): ReturnType<typeof callable> {
  return storage.run(context, callable, ...args);
}
