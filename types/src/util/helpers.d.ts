/**
 * @returns {Application}
 */
export function app(): Application;
/**
 * @template {*} [TValue = *]
 * @param {TValue} value
 * @returns {TValue}
 */
export function clone<TValue extends unknown = any>(value: TValue): TValue;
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
export function config(): Configuration;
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
export function config(key: string, fallback?: any): any;
/**
 * @param {string} value
 * @returns {string}
 */
export function encodeHtmlEntities(value: string): string;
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
export function env(): Environment;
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
export function env(key: string, fallback?: any): any;
/**
 * @param {string} scope
 * @returns {string}
 */
export function manaUniquePrefix(scope: string): string;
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
export function request(): Request;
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
export function request(key: string, fallback?: any): any;
/**
 * @param {string} signature
 * @returns {string}
 */
export function routeSignatureToPattern(signature: string): string;
/**
 * @param {*} value
 * @returns {Buffer}
 */
export function toBuffer(value: any): Buffer;
/**
 * @param {*} value
 * @returns {string}
 */
export function toString(value: any): string;
/**
 * @param {string} path
 * @returns {string}
 */
export function trimHttpPath(path: string): string;
import type Application from '#core/Application.js';
import type Configuration from '#config/Configuration.js';
import type Environment from '#env/Environment.js';
import type Request from '#core/Request.js';
//# sourceMappingURL=helpers.d.ts.map