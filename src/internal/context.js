/**
 * @import { ServerResponse } from 'node:http';
 * 
 * @import { RequestContext, ServerMessage } from '#~';
 * @import { Request } from '#core';
 */

import { AsyncLocalStorage } from 'node:async_hooks';

/** @type {AsyncLocalStorage<RequestContext>} */
const storage = new AsyncLocalStorage();

/**
 * @returns {RequestContext}
 */
function getContext() {
  const context = storage.getStore();

  if (!context) throw new Error('No request context available.');

  return context;
}

/**
 * @returns {Request}
 */
export function getRequest() {
  return getContext().request;
}

/**
 * @returns {ServerResponse}
 */
export function getTransport() {
  return getContext().transport;
}

/**
 * @template {(...args: *[]) => *} [TCallable = *]
 *
 * @param {RequestContext} context
 * @param {TCallable} callback
 * @param {Parameters<TCallable>} args
 * @return {Promise<ReturnType<TCallable>>}
 */
export async function runInContext(context, callback, ...args) {
  return await storage.run(context, callback, ...args);
}
