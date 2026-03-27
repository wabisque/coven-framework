/**
 * @import { ManaPosition } from '#~';
 */

import { randomBytes, randomUUID } from 'node:crypto';
import { toLines } from '#util';

/**
 * @param {string} source
 * @param {number} number
 * @returns {string}
 */
export function getLine(source, number) {
  const lines = toLines(source);

  if (number < 1 || number > lines.length)
    throw new RangeError(`Line number ${number} is out of range. Source has ${lines.length} lines.`);

  return lines[(number | 0) - 1];
}

/**
 * @param {string} tab
 * @returns {string}
 */
export function generatePrefix(tab) {
  return (tab + randomUUID().replace(/-/g, '') + randomBytes(16).toString('hex'));
}

/**
 * @param {string} source
 * @param {number} index
 * @returns {ManaPosition}
 */
export function getPosition(source, index) {
  if (index < 0 || index >= (source.length || 1))
    throw new RangeError(`Index ${index} is out of range. Source has ${source.length} characters.`);

  const lines = toLines(source.slice(0, index |= 0));

  return {
    index,
    line: lines.length,
    column: /** @type {string} */ (lines.at(-1)).length + 1,
  };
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
