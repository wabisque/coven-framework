import config from '#config';
import core from '#core';
import env from '#env';
import error from '#error';
import facade from '#facade';
import mana from '#mana';
import middleware from '#middleware';
import provider from '#provider';
import routing from '#routing';
import server from '#server';

import Container from '#util/Container.js';

/**
 * @template {Container} [TContainer = *]
 * @template {Object} [TValue = *]
 * 
 * @typedef ContainerBinding
 * @property {ContainerBindingFactory<TContainer, TValue> | (new (...args: *[]) => TValue)} concrete
 * @property {boolean} shared
 */

/**
 * @template {Container} [TContainer = *]
 * @template {Object} [TValue = *]
 * @template {new (...args: *[]) => TValue} [TAbstract = *]
 * 
 * @callback ContainerBindingFactory
 * @param {TContainer} container
 * @param {...Partial<ConstructorParameters<TAbstract>>} args
 * @returns {TValue}
 */

/**
 * @template {new (...args: *[]) => *} TDependable
 * 
 * @typedef Dependable
 * @property {TDependable} new
 * @property {{[K in keyof ConstructorParameters<TDependable>]: (new (...args: *[]) => ConstructorParameters<TDependable>[K]) | (() => ConstructorParameters<TDependable>[K]) | undefined}} __dependencies__
 */

/**
 * @typedef EnvironmentParsingContext
 * @property {EnvironmentParsingToken['type']} type
 * @property {string} buffer
 * @property {string} source
 * @property {string} fallback
 * @property {NonNullable<EnvironmentParsingToken['direction']>?} direction
 * @property {boolean} force
 * @property {EnvironmentParsingToken[]} tokens
 */

/**
 * @typedef EnvironmentParsingToken
 * @property {'ESCAPE' | 'LITERAL' | 'VARIABLE'} type
 * @property {string} source
 * @property {string} value
 * @property {string?} [fallback]
 * @property {('ALTERNATE' | 'DEFAULT')?} [direction]
 * @property {boolean} [force]
 */

/**
 * @template {Object} [TContext = *]
 * @template {*} [TInput = *]
 * 
 * @callback FiniteAutomatonTransition
 * @param {TContext} context
 * @param {TInput | undefined} input
 * @param {string?} previousState
 * @returns {string | null | undefined | void}
 */

/**
 * @typedef {'ACL' | 'BIND' | 'CHECKOUT' | 'CONNECT' | 'COPY' | 'DELETE' | 'GET' | 'HEAD' | 'LINK' | 'LOCK' | 'M-SEARCH' | 'MERGE' | 'MKACTIVITY' | 'MKCALENDAR' | 'MKCOL' | 'MOVE' |'NOTIFY' | 'OPTIONS' | 'PATCH' | 'POST' | 'PROPFIND' | 'PROPPATCH' | 'PURGE' |'PUT' | 'QUERY' | 'REBIND' | 'REPORT' | 'SEARCH' | 'SOURCE' | 'SUBSCRIBE' | 'TRACE' | 'UNBIND' | 'UNLINK' | 'UNLOCK' | 'UNSUBSCRIBE'} HttpMethod
 */

/**
 * @typedef {100 | 101 | 102 | 103 | 200 | 201 | 202 | 203 | 204 | 205 | 206 | 207 | 208 | 226 | 300 | 301 | 302 | 303 | 304 | 305 | 307 | 308 | 400 | 401 | 402 | 403 | 404 | 405 | 406 | 407 | 408 | 409 | 410 | 411 | 412 | 413 | 414 | 415 | 416 | 417 | 418 | 421 | 422 | 423 | 424 | 425 | 426 | 428 | 429 | 431 | 451 | 500 | 501 | 502 | 503 | 504 | 505 | 506 | 507 | 508 | 509 | 510 | 511} HttpStatusCode
 */

/**
 * @typedef ManaAssembly
 * @property {string} code
 * @property {Record<string, *>} state
 */

/**
 * @callback ManaDecorator
 * @param {*} value
 * @returns {string | Promise<string>}
 */

/**
 * @typedef ManaParsingToken
 * @property {'ESCAPE' | 'EXPRESSION' | 'LITERAL'} type
 * @property {string} source
 * @property {string} value
 * @property {boolean} [executable]
 * @property {ManaDecorator[]} [decorators]
 */

/**
 * @typedef ManaExpressionDirectiveEngagementContext
 * @property {number} index
 * @property {string} buffer
 * @property {string} braces
 * @property {string} cap
 */

/**
 * @callback ManaRenderFunction
 * @returns {Promise<string>}
 */

/**
 * @typedef {PipelinePipeAction<import('#core').Request, import('#core').Response>} MiddlewareAction
 */

/**
 * @template {import('#middleware').Middleware} [TMiddleware = *]
 * 
 * @typedef {string | MiddlewareUsable<TMiddleware>} MiddlewareAssignable
 */

/**
 * @template {import('#middleware').Middleware} [TMiddleware = *]
 * 
 * @typedef {[middleware: new (...args: *[]) => TMiddleware, ...args: Parameters<TMiddleware['handle']> extends [*, *, ...infer IRest] ? IRest : never]} MiddlewareExecutableAbstract
 */

/**
 * @typedef {PipelinePipeExecutableAction<import('#core').Request, import('#core').Response, MiddlewareAction>} MiddlewareExecutableAction
 */

/**
 * @template {import('#middleware').Middleware} [TMiddleware = *]
 * 
 * @typedef {typeof import('#middleware').Middleware | MiddlewareAction | MiddlewareExecutableAbstract<TMiddleware> | MiddlewareExecutableAction} MiddlewareUsable
 */

/**
 * @template {*} [TOutput = *]
 * 
 * @callback PipelineAdvance
 * @returns {Promise<TOutput>}
 */

/**
 * @template {*} [TInput = *]
 * @template {*} [TOutput = *]
 * 
 * @typedef {PipelinePipeAction<TInput, TOutput> | PipelinePipeEntity<TInput, TOutput> | PipelinePipeExecutable<TInput, TOutput>} PipelinePipe
 */

/**
 * @template {*} [TInput = *]
 * @template {*} [TOutput = *]
 * 
 * @typedef {PipelinePipeExecutableAction<TInput, TOutput> | PipelinePipeExecutableEntity<TInput, TOutput>} PipelinePipeExecutable
 */

/**
 * @template {*} [TInput = *]
 * @template {*} [TOutput = *]
 * @template {PipelinePipeAction<TInput, TOutput>} [TAction = PipelinePipeAction<TInput, TOutput>]
 * 
 * @typedef {[pipe: TAction, ...args: Parameters<TAction> extends [*, *, ...infer IRest] ? IRest : never]} PipelinePipeExecutableAction
 */

/**
 * @template {*} [TInput = *]
 * @template {*} [TOutput = *]
 * @template {PipelinePipeEntity<TInput, TOutput>} [TEntity = PipelinePipeEntity<TInput, TOutput>]
 * 
 * @typedef {[pipe: TEntity, ...args: Parameters<TEntity['handle']> extends [*, *, ...infer IRest] ? IRest : never]} PipelinePipeExecutableEntity
 */

/**
 * @template {*} [TInput = *]
 * @template {*} [TOutput = *]
 * 
 * @callback PipelinePipeAction
 * @param {TInput} input
 * @param {PipelineAdvance<TOutput>} next
 * @param {...* | never} args
 * @returns {TOutput | Promise<TOutput>}
 */

/**
 * @template {*} [TInput = *]
 * @template {*} [TOutput = *]
 * 
 * @typedef PipelinePipeEntity
 * @property {PipelinePipeAction<TInput, TOutput>} handle
 */

/**
 * @template {*} [TInput = *]
 * @template {*} [TOutput = *]
 * 
 * @callback PipelinePump
 * @param {TInput} input
 * @returns {TOutput | Promise<TOutput>}
 */

/**
 * @typedef QueryParsingToken
 * @property {string} key
 * @property {string} value
 */

/**
 * @template {Object} [TController = *]
 * 
 * @typedef {RouteActionFunction | RouteActionTuple<TController>} RouteAction
 */

/**
 * @typedef {PipelinePump<import('#core').Request>} RouteActionFunction
 */

/**
 * @template {Object} [TController = *]
 * 
 * @typedef {[controller: new (...args: *[]) => TController, action: keyof {[K in keyof TController]: TController[K] extends RouteActionFunction ? K : never}]} RouteActionTuple
 */

/**
 * @typedef RouteGroup
 * @property {string?} prefix
 * @property {MiddlewareAssignable[]?} middleware
 * @property {string?} name
 */

/**
 * @typedef {string | RouteGroupCallbackAction} RouteGroupCallback
 */

/**
 * @callback RouteGroupCallbackAction
 * @returns {void | Promise<void>}
 */

/**
 * @typedef RouteSignatureParsingContext
 * @property {string} buffer
 * @property {string} braces
 * @property {RouteSignatureParsingToken[]} tokens
 */

/**
 * @typedef RouteSignatureParsingToken
 * @property {'LITERAL' | 'SEPARATOR' | 'PARAMETER'} type
 * @property {string} value
 * @property {string} [regexp]
 * @property {boolean} [optional]
 */

/**
 * @typedef ServerMessage
 * @property {HttpMethod} method
 * @property {string} url
 * @property {import('node:http').IncomingHttpHeaders} headers
 * @property {Buffer} body
 */

export * from '#config';
export * from '#core';
export * from '#env';
export * from '#error';
export * from '#facade';
export * from '#mana';
export * from '#middleware';
export * from '#provider';
export * from '#routing';
export * from '#server';

export default {
  ...config,
  ...core,
  ...env,
  ...error,
  ...facade,
  ...mana,
  ...middleware,
  ...provider,
  ...routing,
};
