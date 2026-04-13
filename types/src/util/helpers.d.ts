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
 * @param {[_?: string, __?: *]} args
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
 * @param {[_?: string, __?: *]} args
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
 * @param {[_?: string, __?: *]} args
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
 * @param {[_?: string, __?: *]} args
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
 * @param {[_?: string, __?: *]} args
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
 * @param {[_?: string, __?: *]} args
 * @returns {Request}
 */
export function request(key: string, fallback?: any): any;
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
export function response(): typeof ResponseFacade;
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
export function response(options: ResponseOptions): Response;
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
export function response(body?: string | Buffer<ArrayBufferLike> | undefined, options?: ResponseOptions | undefined): Response;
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
export function view(): typeof ViewFacade;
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
export function view(target: string, options?: ManaTemplateOptions | undefined): ManaView;
/**
 * @template {*} [TValue = *]
 *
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
 * @returns {ErrorTraceEntry[]}
 */
export function generateTrace(error: Error): ErrorTraceEntry[];
/**
 * @param {string} path
 * @param {SanitizeHttpPathOptions} [options = {}]
 * @returns {string}
 */
export function sanitizeHttpPath(path: string, options?: SanitizeHttpPathOptions): string;
/**
 * @param {string} string
 * @returns {string[]}
 */
export function toLines(string: string): string[];
import type { Application } from '#core';
import type { Configuration } from '#config';
import type { Environment } from '#env';
import type { Request } from '#request';
import { ResponseFacade } from '#facade';
import type { ResponseOptions } from '#~';
import type { Response } from '#response';
import { ViewFacade } from '#facade';
import type { ManaTemplateOptions } from '#~';
import type { ManaView } from '#mana';
import type { ErrorTraceEntry } from '#~';
import type { SanitizeHttpPathOptions } from '#~';
//# sourceMappingURL=helpers.d.ts.map