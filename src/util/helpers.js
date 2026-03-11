/**
 * @import { Configuration } from '#config';
 * @import { Application, Request } from '#core';
 * @import { Environment } from '#env';
 */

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

  if (key == null)
    return config;

  return config.get(key, fallback);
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

  if (key == null)
    return env;

  return env.get(key, fallback);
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

  if (key == null)
    return response;

  return response.get(key, fallback);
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

  if (value instanceof RegExp)
    return /** @type {TValue} */ (new RegExp(value));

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
 * @param {string} value
 * @returns {string}
 */
export function encodeHtmlEntities(value) {
  return value.replace(/[\u00A0-\u9999<>\&]/g, char => `&#x${char.charCodeAt(0).toString(16)};`);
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

/**
 * @param {string} path
 * @returns {string}
 */
export function trimHttpPath(path) {
  return path
    .replace(/(^[\\/]*)|[\\/]+/g, '/')
    .replace(/[\\/]+$/g, '');
}
