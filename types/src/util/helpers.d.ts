/**
 * @returns {Application}
 */
export function app(): Application;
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
 * @template {*} [TValue = *]
 * @param {TValue} value
 * @returns {TValue}
 */
export function clone<TValue extends unknown = any>(value: TValue): TValue;
/**
 * @param {string} value
 * @returns {string}
 */
export function encodeHtmlEntities(value: string): string;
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
import type { Application } from '#core';
import type { Configuration } from '#config';
import type { Environment } from '#env';
import type { Request } from '#core';
//# sourceMappingURL=helpers.d.ts.map