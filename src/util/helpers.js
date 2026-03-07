/**
 * @import Configuration from '#config/Configuration.js';
 * @import Application from '#core/Application.js';
 * @import Request from '#core/Request.js';
 * @import Environment from '#env/Environment.js';
 */

import { randomBytes, randomUUID } from 'node:crypto';

import { getApp } from '#internal/app.js';
import { getConfig } from '#internal/config.js';
import { getContext } from '#internal/context.js';
import { getEnv } from '#internal/env.js';

/**
 * @returns {Application}
 */
export function app() {
  return getApp();
}

/**
 * @template {*} [TValue = *]
 * @param {TValue} value
 * @returns {TValue}
 */
export function clone(value) {
  if (typeof value != 'object' || !value)
    return value;

  if (value instanceof Buffer)
    return /** @type {TValue} */ (Buffer.from(value));

  if (value instanceof Map)
    return /** @type {TValue} */ (new Map(value.entries().map(clone)));

  if (value instanceof Set)
    return /** @type {TValue} */ (new Set(value.values().map(clone)));

  const object = Array.isArray(value) ? [] : Object.create(Object.getPrototypeOf(value));
  const descriptors = Object.getOwnPropertyDescriptors(value);

  for (const key in descriptors) {
    Object.defineProperty(object, key, {
      ...descriptors[key],
      value: clone(descriptors[key].value),
    });
  }

  return object;
}

/**
 * @overload
 * @returns {Configuration}
 * 
 * @overload
 * @param {string} key
 * @param {*} [fallback]
 * @returns {*}
 * 
 * @param {string} [key]
 * @param {*} [fallback] 
 * @returns {*}
 */
export function config(key = undefined, fallback = undefined) {
  const config = getConfig();

  if (!key)
    return config;

  return config.get(key, fallback);
}

/**
 * @param {string} value
 * @returns {string}
 */
export function encodeHtmlEntities(value) {
  return value.replace(/[\u00A0-\u9999<>\&]/g, char => `&#x${char.charCodeAt(0).toString(16)};`);
}

/**
 * @overload
 * @returns {Environment}
 * 
 * @overload
 * @param {string} key
 * @param {*} [fallback]
 * @returns {*}
 * 
 * @param {string} [key]
 * @param {*} [fallback]
 * @returns {*}
 */
export function env(key = undefined, fallback = undefined) {
  const env = getEnv();

  if (!key)
    return env;

  return env.get(key, fallback);
}

/**
 * @param {string} scope
 * @returns {string}
 */
export function manaUniquePrefix(scope) {
  return scope + randomUUID().replace(/-/g, '') + randomBytes(16).toString('hex');
}

/**
 * @overload
 * @returns {Request}
 * 
 * @overload
 * @param {string} key
 * @param {*} [fallback]
 * @returns {*}
 * 
 * @param {string} [key]
 * @param {*} [fallback]
 * @returns {Request}
 */
export function request(key = undefined, fallback = undefined) {
  const response = getContext();

  if (!key)
    return response;

  return response.get(key, fallback);
}

/**
 * @param {string} signature
 * @returns {string}
 */
export function routeSignatureToPattern(signature) {
  const segments = trimHttpPath(signature)
    .split('/')
    .filter(Boolean)
    .reduce((acc, segment, index) => {
      const regexp = /\{(?<name>[A-Za-z_$][A-Za-z\d_$]*)(?<optional>\?)?\}/g;

      if (regexp.test(segment)) {
        if (index == 0)
          acc.push('/');

        let matchIndex = 0;

        for (const match of segment.matchAll((regexp.lastIndex = 0, regexp))) {
          if (match.index > matchIndex) {
            if (matchIndex == 0)
              acc.push('/');

            acc.push(segment.substring(matchIndex, match.index));
          }

          // @ts-ignore
          acc.push(`(?:${matchIndex == 0 && index > 0 ? '/' : ''}(?<${match.groups?.name}>[^${RegExp.escape(segment[match.index + match[0].length] ?? '/')}]+))${match.groups?.optional ?? ''}`)
        }
      } else
        // @ts-ignore
        acc.push('/', RegExp.escape(segment));

      return acc;
    }, /** @type {string[]} */([]));

  return `^${segments.join('')}$`;
}

/**
 * @param {*} value
 * @returns {Buffer}
 */
export function toBuffer(value) {
  if (value instanceof Buffer)
    return value;

  if (typeof value == 'string')
    return Buffer.from(value);

  try {
    return Buffer.from(JSON.stringify(value));
  } catch (error) {
    throw new Error(`Cannot serialize response body: ${/** @type {Error} */(error).message}`);
  }
}

/**
 * @param {*} value
 * @returns {string}
 */
export function toString(value) {
  if (value == null)
    return '';

  if (typeof value != 'string') {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }

  return value;
}

/**
 * @param {string} path
 * @returns {string}
 */
export function trimHttpPath(path) {
  return path
    .replace(/(^[\\/]*)|[\\/]+/g, '/')
    .replace(/[\\/]+$/g, '');
}
