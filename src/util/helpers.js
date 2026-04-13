/**
 * @import { ErrorTraceEntry, ManaTemplateOptions, ResponseOptions, SanitizeHttpPathOptions } from '#~';
 * @import { Configuration } from '#config';
 * @import { Application } from '#core';
 * @import { Environment } from '#env';
 * @import { ManaView } from '#mana';
 * @import { Request } from '#request';
 * @import { Response } from '#response';
 */

import { ResponseFacade, ViewFacade } from '#facade';
import { getApp } from '#internal/app.js';
import { getConfig } from '#internal/config.js';
import { getRequest } from '#internal/context.js';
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
 * @param {[_?: string, __?: *]} args
 * @returns {*}
 */
export function config(...args) {
  const config = getConfig();

  if (!args.length)
    return config;

  let [key, fallback] = args;

  return config.get(/** @type {string} */(key), fallback);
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
 * @param {[_?: string, __?: *]} args
 * @returns {*}
 */
export function env(...args) {
  const env = getEnv();

  if (!args?.length)
    return env;

  let [key, fallback] = args;

  return env.get(/** @type {string} */(key), fallback);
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
 * @param {[_?: string, __?: *]} args
 * @returns {Request}
 */
export function request(...args) {
  const response = getRequest();

  if (!args.length)
    return response;

  let [key, fallback] = args;

  return response.get(/** @type {string} */(key), fallback);
}

/**
 * @overload
 * @returns {typeof ResponseFacade}
 * 
 * @overload
 * @param {ResponseOptions} options
 * @returns {Response}
 * 
 * @overload
 * @param {string | Buffer} [body]
 * @param {ResponseOptions} [options]
 * @returns {Response}
 *
 * @param {[_?: string | Buffer | ResponseOptions, __?: ResponseOptions]} args
 * @returns {Response | typeof ResponseFacade}
 */
export function response(...args) {
  if (!args.length)
    return ResponseFacade;

  let [data, options] = args;

  return ResponseFacade.raw(/** @type {string | Buffer} */(data), options);
}

/**
 * @overload
 * @returns {typeof ViewFacade}
 * 
 * @overload
 * @param {string} target
 * @param {ManaTemplateOptions} [options]
 * @returns {ManaView}
 *
 * @param {[_?: string, __?: ManaTemplateOptions]} args
 * @returns {ManaView | typeof ViewFacade}
 */
export function view(...args) {
  if (!args.length)
    return ViewFacade;

  let [source, options] = args;

  return ViewFacade.render(/** @type {string} */(source), options);
}

/**
 * @template {*} [TValue = *]
 * 
 * @param {TValue} value
 * @returns {TValue}
 */
export function clone(value) {
  if (typeof value != 'object' || !value) return value;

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

  for (const key in descriptors)
    Object.defineProperty(object, key, { ...descriptors[key], value: clone(descriptors[key].value) });

  return object;
}

/**
 * @param {string} value
 * @returns {string}
 */
export function encodeHtmlEntities(value) {
  return value.replace(/[\u00A0-\u9999<>\&]/g, (char) => `&#x${char.charCodeAt(0).toString(16)};`);
}

/**
 * @param {Error} error
 * @returns {ErrorTraceEntry[]}
 */
export function generateTrace(error) {
  /** @type {ErrorTraceEntry[]} */
  const trace = [];
  const lines = toLines(error.stack ?? '');
  const previewRegexp = /^(?<file>.*):(?<line>\d+)$/;
  const caretRegexp = /^[^\S\n\r]*\^+$/;
  const genericRegexp = /at (?:(?<function>.+) \((?<file>.*):(?<line>\d+):(?<column>\d+)\)|(?<file0>.*):(?<line0>\d+):(?<column0>\d+))/;

  for (let index = 0; index < lines.length; index++) {
    let match = lines[index].match(previewRegexp);

    if (match && lines[index + 2]?.match(caretRegexp)) {
      const { file = '', line } = /** @type {Record<string, string>} */ (match.groups);
      const column = lines[index + 2].length - lines[index + 2].trimStart().length + 1;
      const span = lines[index + 2].trim().length;

      trace.push({
        source: {
          index,
          lines: lines.slice(index, index + 3),
        },
        function: '<module>',
        file,
        line: Number(line),
        column,
        span,
        anonymous: true,
        preview: true,
      });

      continue;
    }

    match = lines[index].match(genericRegexp);

    if (match) {
      const groups = /** @type {Record<string, string>} */ (match.groups);
      const { function: func = '<anonymous>', file = groups.file0, line = groups.line0, column = groups.column0 } = groups;

      trace.push({
        source: {
          index,
          lines: lines.slice(index, index + 1),
        },
        function: func,
        file,
        line: Number(line),
        column: Number(column),
        span: 1,
        anonymous: !groups.function,
        preview: false,
      });
    }
  }

  return trace;
}

/**
 * @param {string} path
 * @param {SanitizeHttpPathOptions} [options = {}]
 * @returns {string}
 */
export function sanitizeHttpPath(path, options = {}) {
  let { trim = false, decode = false, absolute = false } = options;

  if (trim)
    path = new URL(path, 'file://').pathname;

  if (decode)
    path = decodeURIComponent(path);

  return path.replace(/^[\\/]*/g, absolute ? '/' : '').replace(/[\\/]+/g, '/');
}

/**
 * @param {string} string
 * @returns {string[]}
 */
export function toLines(string) {
  return string.split(/\n|\r|\r\n/);
}
