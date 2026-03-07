import { randomBytes, randomUUID } from 'node:crypto';

/**
 * @param {string} scope
 * @returns {string}
 */
export function getPrefix(scope) {
  return scope + randomUUID().replace(/-/g, '') + randomBytes(16).toString('hex');
}
