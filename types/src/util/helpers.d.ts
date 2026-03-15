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
 * @overload
 * @param {Buffer} [body]
 * @param {HttpStatusCode} [status]
 * @param {OutgoingHttpHeaders} [headers]
 * @returns {Response}
 *
 * @overload
 * @returns {typeof ResponseFacade}
 *
 * @param {*[]} args
 * @returns {Response | typeof ResponseFacade}
 */
export function response(body?: Buffer<ArrayBufferLike> | undefined, status?: HttpStatusCode | undefined, headers?: OutgoingHttpHeaders | undefined): Response;
/**
 * @overload
 * @param {Buffer} [body]
 * @param {HttpStatusCode} [status]
 * @param {OutgoingHttpHeaders} [headers]
 * @returns {Response}
 *
 * @overload
 * @returns {typeof ResponseFacade}
 *
 * @param {*[]} args
 * @returns {Response | typeof ResponseFacade}
 */
export function response(): typeof ResponseFacade;
/**
 * @overload
 * @param {string} path
 * @param {Record<string, *>} [data]
 * @returns {Promise<ManaView>}
 *
 * @overload
 * @param {string} template
 * @param {Record<string, *> | undefined} data
 * @param {true} raw
 * @returns {Promise<ManaView>}
 *
 * @overload
 * @returns {typeof ViewFacade}
 *
 * @param {*[]} args
 * @returns {Promise<ManaView> | typeof ViewFacade}
 */
export function view(path: string, data?: Record<string, any> | undefined): Promise<ManaView>;
/**
 * @overload
 * @param {string} path
 * @param {Record<string, *>} [data]
 * @returns {Promise<ManaView>}
 *
 * @overload
 * @param {string} template
 * @param {Record<string, *> | undefined} data
 * @param {true} raw
 * @returns {Promise<ManaView>}
 *
 * @overload
 * @returns {typeof ViewFacade}
 *
 * @param {*[]} args
 * @returns {Promise<ManaView> | typeof ViewFacade}
 */
export function view(template: string, data: Record<string, any> | undefined, raw: true): Promise<ManaView>;
/**
 * @overload
 * @param {string} path
 * @param {Record<string, *>} [data]
 * @returns {Promise<ManaView>}
 *
 * @overload
 * @param {string} template
 * @param {Record<string, *> | undefined} data
 * @param {true} raw
 * @returns {Promise<ManaView>}
 *
 * @overload
 * @returns {typeof ViewFacade}
 *
 * @param {*[]} args
 * @returns {Promise<ManaView> | typeof ViewFacade}
 */
export function view(): typeof ViewFacade;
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
 * @param {Error} error
 * @returns {ErrorTrace[]}
 */
export function generateTrace(error: Error): ErrorTrace[];
/**
 * @param {string} path
 * @returns {string}
 */
export function trimHttpPath(path: string): string;
import type { Application } from '#core';
import type { Configuration } from '#config';
import type { Environment } from '#env';
import type { Request } from '#core';
import type { HttpStatusCode } from '#~';
import type { OutgoingHttpHeaders } from 'node:http';
import type { Response } from '#response';
import { ResponseFacade } from '#facade';
import type { ManaView } from '#mana';
import { ViewFacade } from '#facade';
import type { ErrorTrace } from '#~';
//# sourceMappingURL=helpers.d.ts.map