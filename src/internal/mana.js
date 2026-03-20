import { randomBytes, randomUUID } from 'node:crypto';

/**
 * @param {string} tab
 * @returns {string}
 */
export function generatePrefix(tab) {
  return (tab + randomUUID().replace(/-/g, '') + randomBytes(16).toString('hex'));
}

/**
 * @param {*} value
 * @returns {string}
 */
export function stringify(value) {
  if (value == null)
    return '';

  if (value instanceof Buffer)
    return value.toString();

  if (typeof value != 'string') {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }

  return value;
}
