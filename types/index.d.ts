export { default as Configuration } from "#config/Configuration.js";
export { default as Application } from "#core/Application.js";
export { default as Request } from "#core/Request.js";
export { default as Response } from "#core/Response.js";
export { default as Environment } from "#env/Environment.js";
export { default as ErrorHandler } from "#error/ErrorHandler.js";
export { default as HttpError } from "#error/HttpError.js";
export { default as NotFoundHttpError } from "#error/NotFoundHttpError.js";
export { default as ServerHttpError } from "#error/ServerHttpError.js";
export { default as RouteFacade } from "#facade/RouteFacade.js";
export { default as ManaCompiler } from "#mana/ManaCompiler.js";
export { default as ManaDirective } from "#mana/ManaDirective.js";
export { default as ConvertsStringsToNullMiddleware } from "#middleware/ConvertsStringsToNullMiddleware.js";
export { default as Middleware } from "#middleware/Middleware.js";
export { default as MiddlewareHandler } from "#middleware/MiddlewareHandler.js";
export { default as ParsesJsonBodyMiddleware } from "#middleware/ParsesJsonBodyMiddleware.js";
export { default as ParsesQueryMiddleware } from "#middleware/ParsesQueryMiddleware.js";
export { default as TrimsStringsMiddleware } from "#middleware/TrimsStringsMiddleware.js";
export { default as ConfigurationProvider } from "#provider/ConfigurationProvider.js";
export { default as EnvironmentProvider } from "#provider/EnvironmentProvider.js";
export { default as Provider } from "#provider/Provider.js";
export { default as Route } from "#routing/Route.js";
export { default as RouteBuilder } from "#routing/RouteBuilder.js";
export { default as RouteFallbackBuilder } from "#routing/RouteFallbackBuilder.js";
export { default as RouteGroupBuilder } from "#routing/RouteGroupBuilder.js";
export { default as RouteMatch } from "#routing/RouteMatch.js";
export { default as Router } from "#routing/Router.js";
export { default as RouterContext } from "#routing/RouterContext.js";
export { default as HttpServer } from "#server/HttpServer.js";
export { default as Container } from "#util/Container.js";
export { default as DataBag } from "#util/DataBag.js";
export { default as FiniteAutomaton } from "#util/FiniteAutomaton.js";
export * from "#util/helpers.js";
export { default as Pipeline } from "#util/Pipeline.js";
export { default as QueryParser } from "#util/QueryParser.js";
export { default as RouteSignatureParser } from "#util/RouteSignatureParser.js";
declare const _default: {
    Pipeline: typeof Pipeline;
    QueryParser: typeof QueryParser;
    RouteSignatureParser: typeof RouteSignatureParser;
    app(): Application;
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
    config(): Configuration;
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
    config(key: string, fallback?: any): any;
    encodeHtmlEntities(value: string): string;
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
    env(): Environment;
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
    env(key: string, fallback?: any): any;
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
    request(): Request;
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
    request(key: string, fallback?: any): any;
    routeSignatureToPattern(signature: string): string;
    toBuffer(value: any): Buffer;
    trimHttpPath(path: string): string;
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
    validateRouteSignature(signature: string): boolean;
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
    validateRouteSignature(signature: string, assert: true): void;
    Configuration: typeof Configuration;
    Application: typeof Application;
    Request: typeof Request;
    Response: typeof Response;
    Environment: typeof Environment;
    ErrorHandler: typeof ErrorHandler;
    HttpError: typeof HttpError;
    NotFoundHttpError: typeof NotFoundHttpError;
    ServerHttpError: typeof ServerHttpError;
    RouteFacade: typeof RouteFacade;
    ManaCompiler: typeof ManaCompiler;
    ManaDirective: typeof ManaDirective;
    ConvertsStringsToNullMiddleware: typeof ConvertsStringsToNullMiddleware;
    Middleware: typeof Middleware;
    MiddlewareHandler: typeof MiddlewareHandler;
    ParsesJsonBodyMiddleware: typeof ParsesJsonBodyMiddleware;
    ParsesQueryMiddleware: typeof ParsesQueryMiddleware;
    TrimsStringsMiddleware: typeof TrimsStringsMiddleware;
    ConfigurationProvider: typeof ConfigurationProvider;
    EnvironmentProvider: typeof EnvironmentProvider;
    Provider: typeof Provider;
    Route: typeof Route;
    RouteBuilder: typeof RouteBuilder;
    RouteFallbackBuilder: typeof RouteFallbackBuilder;
    RouteGroupBuilder: typeof RouteGroupBuilder;
    RouteMatch: typeof RouteMatch;
    Router: typeof Router;
    RouterContext: typeof RouterContext;
    HttpServer: typeof HttpServer;
    Container: typeof Container;
    DataBag: typeof DataBag;
    FiniteAutomaton: typeof FiniteAutomaton;
};
export default _default;
export type ContainerBinding<TContainer extends Container = any, TValue extends Object = any> = {
    concrete: ContainerBindingFactory<TContainer, TValue> | (new (...args: any[]) => TValue);
    shared: boolean;
};
export type ContainerBindingFactory<TContainer extends Container = any, TValue extends Object = any, TAbstract extends new (...args: any[]) => TValue = any> = (container: TContainer, ...args: Partial<ConstructorParameters<TAbstract>>[]) => TValue;
export type Dependable<TDependable extends new (...args: any[]) => any> = {
    new: TDependable;
    __dependencies__: { [K in keyof ConstructorParameters<TDependable>]: (new (...args: any[]) => ConstructorParameters<TDependable>[K]) | (() => ConstructorParameters<TDependable>[K]) | undefined; };
};
export type FiniteAutomatonTransition<TContext extends Object = any, TInput extends unknown = any> = (context: TContext, input: TInput, previousState: string | null) => string | null | undefined | void;
export type HttpMethod = "ACL" | "BIND" | "CHECKOUT" | "CONNECT" | "COPY" | "DELETE" | "GET" | "HEAD" | "LINK" | "LOCK" | "M-SEARCH" | "MERGE" | "MKACTIVITY" | "MKCALENDAR" | "MKCOL" | "MOVE" | "NOTIFY" | "OPTIONS" | "PATCH" | "POST" | "PROPFIND" | "PROPPATCH" | "PURGE" | "PUT" | "QUERY" | "REBIND" | "REPORT" | "SEARCH" | "SOURCE" | "SUBSCRIBE" | "TRACE" | "UNBIND" | "UNLINK" | "UNLOCK" | "UNSUBSCRIBE";
export type HttpStatusCode = 100 | 101 | 102 | 103 | 200 | 201 | 202 | 203 | 204 | 205 | 206 | 207 | 208 | 226 | 300 | 301 | 302 | 303 | 304 | 305 | 307 | 308 | 400 | 401 | 402 | 403 | 404 | 405 | 406 | 407 | 408 | 409 | 410 | 411 | 412 | 413 | 414 | 415 | 416 | 417 | 418 | 421 | 422 | 423 | 424 | 425 | 426 | 428 | 429 | 431 | 451 | 500 | 501 | 502 | 503 | 504 | 505 | 506 | 507 | 508 | 509 | 510 | 511;
export type ManaDirectiveCompilationResult = {
    output: string;
    index: number;
};
export type MiddlewareAction = PipelinePipeAction<Request, Response>;
export type MiddlewareAssignable<TMiddleware extends Middleware = any> = string | MiddlewareUsable<TMiddleware>;
export type MiddlewareExecutableAbstract<TMiddleware extends Middleware = any> = [middleware: new (...args: any[]) => TMiddleware, ...args: Parameters<TMiddleware["handle"]> extends [any, any, ...infer IRest] ? IRest : never];
export type MiddlewareExecutableAction = PipelinePipeExecutableAction<Request, Response, MiddlewareAction>;
export type MiddlewareUsable<TMiddleware extends Middleware = any> = typeof Middleware | MiddlewareAction | MiddlewareExecutableAbstract<TMiddleware> | MiddlewareExecutableAction;
export type PipelineAdvance<TOutput extends unknown = any> = () => Promise<TOutput>;
export type PipelinePipe<TInput extends unknown = any, TOutput extends unknown = any> = PipelinePipeAction<TInput, TOutput> | PipelinePipeEntity<TInput, TOutput> | PipelinePipeExecutable<TInput, TOutput>;
export type PipelinePipeExecutable<TInput extends unknown = any, TOutput extends unknown = any> = PipelinePipeExecutableAction<TInput, TOutput> | PipelinePipeExecutableEntity<TInput, TOutput>;
export type PipelinePipeExecutableAction<TInput extends unknown = any, TOutput extends unknown = any, TAction extends PipelinePipeAction<TInput, TOutput> = PipelinePipeAction<TInput, TOutput>> = [pipe: TAction, ...args: Parameters<TAction> extends [any, any, ...infer IRest] ? IRest : never];
export type PipelinePipeExecutableEntity<TInput extends unknown = any, TOutput extends unknown = any, TEntity extends PipelinePipeEntity<TInput, TOutput> = PipelinePipeEntity<TInput, TOutput>> = [pipe: TEntity, ...args: Parameters<TEntity["handle"]> extends [any, any, ...infer IRest] ? IRest : never];
export type PipelinePipeAction<TInput extends unknown = any, TOutput extends unknown = any> = (input: TInput, next: PipelineAdvance<TOutput>, ...args: (any | never)[]) => TOutput | Promise<TOutput>;
export type PipelinePipeEntity<TInput extends unknown = any, TOutput extends unknown = any> = {
    handle: PipelinePipeAction<TInput, TOutput>;
};
export type PipelinePump<TInput extends unknown = any, TOutput extends unknown = any> = (input: TInput) => TOutput | Promise<TOutput>;
export type QueryParsingToken = {
    key: string;
    value: string;
};
export type RouteAction<TController extends Object = any> = RouteActionFunction | RouteActionTuple<TController>;
export type RouteActionFunction = PipelinePump<Request>;
export type RouteActionTuple<TController extends Object = any> = [controller: new (...args: any[]) => TController, action: keyof { [K in keyof TController]: TController[K] extends RouteActionFunction ? K : never; }];
export type RouteGroup = {
    prefix: string | null;
    middleware: MiddlewareAssignable[] | null;
    name: string | null;
};
export type RouteGroupCallback = string | RouteGroupCallbackAction;
export type RouteGroupCallbackAction = () => void | Promise<void>;
export type RouteSignatureParsingContext = {
    buffer: string;
    braces: string;
    tokens: RouteSignatureParsingToken[];
};
export type RouteSignatureParsingToken = {
    type: "LITERAL" | "SEPARATOR" | "PARAMETER";
    value: string;
    regexp?: string | undefined;
    optional?: boolean | undefined;
};
export type ServerMessage = {
    method: HttpMethod;
    url: string;
    headers: import("node:http").IncomingHttpHeaders;
    body: Buffer;
};
import Application from '#core/Application.js';
import Configuration from '#config/Configuration.js';
import Environment from '#env/Environment.js';
import Request from '#core/Request.js';
import Container from '#util/Container.js';
import Response from '#core/Response.js';
import Middleware from '#middleware/Middleware.js';
//# sourceMappingURL=index.d.ts.map