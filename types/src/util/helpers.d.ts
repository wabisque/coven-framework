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
 * @param {string} path
 * @returns {string}
 */
export function trimHttpPath(path: string): string;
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
export function validateRouteSignature(signature: string): boolean;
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
export function validateRouteSignature(signature: string, assert: true): void;
import type Application from '#core/Application.js';
import type Configuration from '#config/Configuration.js';
import type Environment from '#env/Environment.js';
import type Request from '#core/Request.js';
//# sourceMappingURL=helpers.d.ts.map