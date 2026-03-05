import Configuration from '#config/Configuration.js';
import Application from '#core/Application.js';
import Request from '#core/Request.js';
import Response from '#core/Response.js';
import Environment from '#env/Environment.js';
import ErrorHandler from '#error/ErrorHandler.js';
import HttpError from '#error/HttpError.js';
import NotFoundHttpError from '#error/NotFoundHttpError.js';
import ServerHttpError from '#error/ServerHttpError.js';
import RouteFacade from '#facade/RouteFacade.js';
import ManaCompiler from '#mana/ManaCompiler.js';
import ManaDirective from '#~/src/mana/ManaExpressionDirective.js';
import ManaManager from '#mana/ManaManager.js';
import ConvertsStringsToNullMiddleware from '#middleware/ConvertsStringsToNullMiddleware.js';
import Middleware from '#middleware/Middleware.js';
import MiddlewareHandler from '#middleware/MiddlewareHandler.js';
import ParsesJsonBodyMiddleware from '#middleware/ParsesJsonBodyMiddleware.js';
import ParsesQueryMiddleware from '#middleware/ParsesQueryMiddleware.js';
import TrimsStringsMiddleware from '#middleware/TrimsStringsMiddleware.js';
import ConfigurationProvider from '#provider/ConfigurationProvider.js';
import EnvironmentProvider from '#provider/EnvironmentProvider.js';
import Provider from '#provider/Provider.js';
import Route from '#routing/Route.js';
import RouteBuilder from '#routing/RouteBuilder.js';
import RouteFallbackBuilder from '#routing/RouteFallbackBuilder.js';
import RouteGroupBuilder from '#routing/RouteGroupBuilder.js';
import RouteMatch from '#routing/RouteMatch.js';
import Router from '#routing/Router.js';
import RouterContext from '#routing/RouterContext.js';
import HttpServer from '#server/HttpServer.js';
import Container from '#util/Container.js';
import DataBag from '#util/DataBag.js';
import FiniteAutomaton from '#util/FiniteAutomaton.js';
import * as helpers from '#util/helpers.js';
import Pipeline from '#util/Pipeline.js';
import QueryParser from '#util/QueryParser.js';
import RouteSignatureParser from '#util/RouteSignatureParser.js';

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
 * @typedef EnvironmentParsingToken
 * @property {'ESCAPE' | 'LITERAL' | 'VARIABLE'} type
 * @property {string} source
 * @property {string} value
 * @property {string} [fallback]
 * @property {'ALTERNATE' | 'DEFAULT'} [direction]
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
 * @callback ManaRenderer
 * @returns {Promise<string>}
 */

/**
 * @typedef {PipelinePipeAction<Request, Response>} MiddlewareAction
 */

/**
 * @template {Middleware} [TMiddleware = *]
 * 
 * @typedef {string | MiddlewareUsable<TMiddleware>} MiddlewareAssignable
 */

/**
 * @template {Middleware} [TMiddleware = *]
 * 
 * @typedef {[middleware: new (...args: *[]) => TMiddleware, ...args: Parameters<TMiddleware['handle']> extends [*, *, ...infer IRest] ? IRest : never]} MiddlewareExecutableAbstract
 */

/**
 * @typedef {PipelinePipeExecutableAction<Request, Response, MiddlewareAction>} MiddlewareExecutableAction
 */

/**
 * @template {Middleware} [TMiddleware = *]
 * 
 * @typedef {typeof Middleware | MiddlewareAction | MiddlewareExecutableAbstract<TMiddleware> | MiddlewareExecutableAction} MiddlewareUsable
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
 * @typedef {PipelinePump<Request>} RouteActionFunction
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

export { default as Configuration } from '#config/Configuration.js';
export { default as Application } from '#core/Application.js';
export { default as Request } from '#core/Request.js';
export { default as Response } from '#core/Response.js';
export { default as Environment } from '#env/Environment.js';
export { default as ErrorHandler } from '#error/ErrorHandler.js';
export { default as HttpError } from '#error/HttpError.js';
export { default as NotFoundHttpError } from '#error/NotFoundHttpError.js';
export { default as ServerHttpError } from '#error/ServerHttpError.js';
export { default as RouteFacade } from '#facade/RouteFacade.js';
export { default as ManaCompiler } from '#mana/ManaCompiler.js';
export { default as ManaDirective } from '#~/src/mana/ManaExpressionDirective.js';
export { default as ManaManager } from '#mana/ManaManager.js';
export { default as ConvertsStringsToNullMiddleware } from '#middleware/ConvertsStringsToNullMiddleware.js';
export { default as Middleware } from '#middleware/Middleware.js';
export { default as MiddlewareHandler } from '#middleware/MiddlewareHandler.js';
export { default as ParsesJsonBodyMiddleware } from '#middleware/ParsesJsonBodyMiddleware.js';
export { default as ParsesQueryMiddleware } from '#middleware/ParsesQueryMiddleware.js';
export { default as TrimsStringsMiddleware } from '#middleware/TrimsStringsMiddleware.js';
export { default as ConfigurationProvider } from '#provider/ConfigurationProvider.js';
export { default as EnvironmentProvider } from '#provider/EnvironmentProvider.js';
export { default as Provider } from '#provider/Provider.js';
export { default as Route } from '#routing/Route.js';
export { default as RouteBuilder } from '#routing/RouteBuilder.js';
export { default as RouteFallbackBuilder } from '#routing/RouteFallbackBuilder.js';
export { default as RouteGroupBuilder } from '#routing/RouteGroupBuilder.js';
export { default as RouteMatch } from '#routing/RouteMatch.js';
export { default as Router } from '#routing/Router.js';
export { default as RouterContext } from '#routing/RouterContext.js';
export { default as HttpServer } from '#server/HttpServer.js';
export { default as Container } from '#util/Container.js';
export { default as DataBag } from '#util/DataBag.js';
export { default as FiniteAutomaton } from '#util/FiniteAutomaton.js';
export * from '#util/helpers.js';
export { default as Pipeline } from '#util/Pipeline.js';
export { default as QueryParser } from '#util/QueryParser.js';
export { default as RouteSignatureParser } from '#util/RouteSignatureParser.js';

export default {
  Configuration,
  Application,
  Request,
  Response,
  Environment,
  ErrorHandler,
  HttpError,
  NotFoundHttpError,
  ServerHttpError,
  RouteFacade,
  ManaCompiler,
  ManaDirective,
  ManaManager,
  ConvertsStringsToNullMiddleware,
  Middleware,
  MiddlewareHandler,
  ParsesJsonBodyMiddleware,
  ParsesQueryMiddleware,
  TrimsStringsMiddleware,
  ConfigurationProvider,
  EnvironmentProvider,
  Provider,
  Route,
  RouteBuilder,
  RouteFallbackBuilder,
  RouteGroupBuilder,
  RouteMatch,
  Router,
  RouterContext,
  HttpServer,
  Container,
  DataBag,
  FiniteAutomaton,
  ...helpers,
  Pipeline,
  QueryParser,
  RouteSignatureParser,
};
