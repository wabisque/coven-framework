/**
 * @import { ManaPosition } from '#~';
 */

import { createHash } from 'node:crypto';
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
 * @param {string} source
 * @returns {string}
 */
export function generateHash(source) {
  return createHash('sha256').update(source).digest('hex');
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
 * @param {string} code
 * @param {string} [separator = ',']
 * @returns {string[]}
 */
export function splitCode(code, separator = ',') {
  const BRACE_ENDS = {
    ')': '(',
    ']': '[',
    '}': '{',
  };
  /** @type {string[]} */
  const result = [];
  let braces = '';
  let escape = false;
  let interpolation = false;
  let split = '';

  for (const char of code) {
    if (escape) {
      split += char;
      escape = false;

      continue;
    }

    if (interpolation) {
      split += char;
      braces += char == '{' ? char : '';
      escape = char == '\\';
      interpolation = false;

      continue;
    }

    if (!braces && char == separator[0]) {
      result.push(split.trim());
      split = '';

      continue;
    }

    const brace = /** @type {string} */ (braces.at(-1));
    const general = /[([{]/.test(brace);

    split += char;

    if (general) {
      if (/[([{'"`]/.test(char))
        braces += char;
      else if (BRACE_ENDS[/** @type {keyof typeof BRACE_ENDS} */ (char)] == brace)
        braces = braces.slice(0, -1);

      continue;
    }

    switch (char) {
      case '\'':
      case '"':
      case '`':
        braces = char == brace ? braces.slice(0, -1) : braces;

        continue;
      case '\\':
        escape = true;

        continue;
      case '$':
        interpolation = brace == '`';

        continue;
    }
  }

  split = split.trim();

  if (split)
    result.push(split);

  return result;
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
      return value?.toString() ?? String(value);
    }
  }

  return value;
}
