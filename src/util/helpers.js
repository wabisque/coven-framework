/**
 * @import Configuration from '#config/Configuration.js';
 * @import Application from '#core/Application.js';
 * @import Request from '#core/Request.js';
 * @import Environment from '#env/Environment.js';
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

  if (!key)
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

  if (!key)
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
 * @param {string} path
 * @returns {string}
 */
export function trimHttpPath(path) {
  return path
    .replace(/(^[\\\/]*)|[\\\/]+/g, '/')
    .replace(/[\\\/]+$/g, '');
}

/**
 * @overload
 * @param {string} signature
 * @returns {boolean}
 * 
 * @overload
 * @param {string} signature
 * @param {true} assert
 * @returns {void}
 * 
 * @param {string} signature
 * @param {boolean} [assert=false]
 * @returns {boolean | void}
 */
export function validateRouteSignature(signature, assert = false) {
  const params = [...signature.matchAll(/\{(?<param>[^\}]*)\}/g)]
    .map(match => {
      /**
       * @type {{name: string?, optional: boolean}}
       */
      const param = {
        name: null,
        optional: false,
      };

      if (match.groups?.param) {
        const match0 = /(?<name>[A-Za-z_$][A-Za-z\d_$]*)(?<optional>\?)?/g.exec(match.groups.param);

        param.name = match0?.groups?.name ?? match.groups?.param;
        param.optional = !!match0?.groups?.optional;
      }

      return param;
    });
  const lastNonoptionalParamIndex = params.findLastIndex(param => !param.optional);
  const firstOptionalParamIndex = params.findIndex(param => param.optional);
  const invalidParam = params.find(param => !param.name?.match(/^[A-Za-z_$][A-Za-z\d_$]*$/g));
  const duplicateParam = params.find((param, index, array) => array.findLastIndex(param0 => param0.name == param.name) != index);
  const balancedBrackets = signature.match(/\{/g)?.length == signature.match(/\}/g)?.length;
  const separatedBrackets = !signature.match(/\}\{/g);
  const validParams = !invalidParam;
  const uniqueParams = !duplicateParam;
  const trailingOptionalParams = firstOptionalParamIndex < 0 || firstOptionalParamIndex > lastNonoptionalParamIndex;

  if (!assert)
    return balancedBrackets && separatedBrackets && validParams && uniqueParams && trailingOptionalParams;

  if (!balancedBrackets)
    throw new Error(`Invalid route "${signature}": Unbalanced braces.`);

  if (!separatedBrackets)
    throw new Error(`Invalid route "${signature}": Parameters cannot be adjacent.`);

  if (!validParams)
    throw new Error(`Invalid route "${signature}": Invalid parameter name "{${invalidParam?.name ?? ''}}".`);

  if (!uniqueParams)
    throw new Error(`Invalid route "${signature}": Duplicate parameter "{${duplicateParam?.name}}".`);

  if (!trailingOptionalParams)
    throw new Error(`Invalid route "${signature}": Required parameters cannot follow optional parameters.`);
}
