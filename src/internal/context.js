/**
 * @import Request from '#core/Request.js';
 */

import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * @type {AsyncLocalStorage<Request>}
 */
const storage = new AsyncLocalStorage;

/**
 * @returns {Request}
 */
export function getContext() {
  const request = storage.getStore();

  if (!request)
    throw new Error('No request context available.');

  return request;
}

/**
 * @template {(...args: *[]) => *} [TCallable = *]
 * 
 * @param {Request} request
 * @param {TCallable} callback
 * @param {Parameters<TCallable>} args
 * @return {Promise<ReturnType<TCallable>>}
 */
export async function runInContext(request, callback, ...args) {
  return await storage.run(request, callback, ...args);
}

export default {
  getContext,
  runInContext,
};
