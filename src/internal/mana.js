import { randomBytes, randomUUID } from 'node:crypto';

/**
 * @param {string} scope
 * @returns {string}
 */
export function getPrefix(scope) {
  return (
    scope + randomUUID().replace(/-/g, '') + randomBytes(16).toString('hex')
  );
}

/**
 * @param {*} value
 * @returns {string}
 */
export function stringify(value) {
  if (value == null) return '';

  if (value instanceof Buffer) return value.toString();

  if (typeof value != 'string') {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }

  return value;
}
