export * from "#config";
export * from "#core";
export * from "#env";
export * from "#error";
export * from "#facade";
export * from "#mana";
export * from "#middleware";
export * from "#provider";
export * from "#qiwi";
export * from "#routing";
export * from "#sarkic";
export * from "#server";
export * from "#util";
export type ContainerBinding<TContainer extends import("#util").Container = any, TValue extends Object = any> = {
    concrete: ContainerBindingFactory<TContainer, TValue> | (new (...args: any[]) => TValue);
    shared: boolean;
};
export type ContainerBindingFactory<TContainer extends import("#util").Container = any, TValue extends Object = any, TAbstract extends new (...args: any[]) => TValue = any> = (container: TContainer, ...args: Partial<ConstructorParameters<TAbstract>>[]) => TValue;
export type Dependable<TDependable extends new (...args: any[]) => any> = {
    new: TDependable;
    __dependencies__: { [K in keyof ConstructorParameters<TDependable>]: (new (...args: any[]) => ConstructorParameters<TDependable>[K]) | (() => ConstructorParameters<TDependable>[K]) | undefined; };
};
export type EnvironmentContext = {
    type: EnvironmentToken["type"];
    buffer: string;
    source: string;
    fallback: string;
    direction: NonNullable<EnvironmentToken["direction"]> | null;
    force: boolean;
    tokens: EnvironmentToken[];
};
export type EnvironmentToken = {
    type: "ESCAPE" | "LITERAL" | "VARIABLE";
    source: string;
    value: string;
    fallback?: string | null | undefined;
    direction?: "ALTERNATE" | "DEFAULT" | null | undefined;
    force?: boolean | undefined;
};
export type FiniteAutomatonTransition<TContext extends Object = any, TInput extends unknown = any> = (context: TContext, input: TInput | undefined, previousState: string | null) => string | null | undefined | void;
export type HttpMethod = "ACL" | "BIND" | "CHECKOUT" | "CONNECT" | "COPY" | "DELETE" | "GET" | "HEAD" | "LINK" | "LOCK" | "M-SEARCH" | "MERGE" | "MKACTIVITY" | "MKCALENDAR" | "MKCOL" | "MOVE" | "NOTIFY" | "OPTIONS" | "PATCH" | "POST" | "PROPFIND" | "PROPPATCH" | "PURGE" | "PUT" | "QUERY" | "REBIND" | "REPORT" | "SEARCH" | "SOURCE" | "SUBSCRIBE" | "TRACE" | "UNBIND" | "UNLINK" | "UNLOCK" | "UNSUBSCRIBE";
export type HttpStatusCode = 100 | 101 | 102 | 103 | 200 | 201 | 202 | 203 | 204 | 205 | 206 | 207 | 208 | 226 | 300 | 301 | 302 | 303 | 304 | 305 | 307 | 308 | 400 | 401 | 402 | 403 | 404 | 405 | 406 | 407 | 408 | 409 | 410 | 411 | 412 | 413 | 414 | 415 | 416 | 417 | 418 | 421 | 422 | 423 | 424 | 425 | 426 | 428 | 429 | 431 | 451 | 500 | 501 | 502 | 503 | 504 | 505 | 506 | 507 | 508 | 509 | 510 | 511;
export type ManaAssembly = {
    code: string;
    state: Record<string, any>;
};
export type ManaDecorator = (value: any) => string | Promise<string>;
export type ManaToken = {
    type: "ESCAPE" | "EXPRESSION" | "LITERAL";
    source: string;
    value: string;
    executable?: boolean | undefined;
    decorators?: ManaDecorator[] | undefined;
};
export type ManaExpressionDirectiveContext = {
    index: number;
    buffer: string;
    braces: string;
    cap: string;
};
export type ManaRenderFunction = () => Promise<string>;
export type MiddlewareAction = PipelinePipeAction<import("#core").Request, import("#core").Response>;
export type MiddlewareAssignable<TMiddleware extends import("#middleware").Middleware = any> = string | MiddlewareUsable<TMiddleware>;
export type MiddlewareExecutableAbstract<TMiddleware extends import("#middleware").Middleware = any> = [middleware: new (...args: any[]) => TMiddleware, ...args: Parameters<TMiddleware["handle"]> extends [any, any, ...infer IRest] ? IRest : never];
export type MiddlewareExecutableAction = PipelinePipeExecutableAction<import("#core").Request, import("#core").Response, MiddlewareAction>;
export type MiddlewareUsable<TMiddleware extends import("#middleware").Middleware = any> = typeof import("#middleware").Middleware | MiddlewareAction | MiddlewareExecutableAbstract<TMiddleware> | MiddlewareExecutableAction;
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
export type QiwiToken = {
    source: string;
    key: string[];
    value: string;
};
export type RouteAction<TController extends new (...args: any[]) => any = any> = RouteActionFunction | RouteActionTuple<TController>;
export type RouteActionFunction = PipelinePump<import("#core").Request>;
export type RouteActionTuple<TController extends new (...args: any[]) => any = any> = [controller: TController, action: keyof { [K in keyof InstanceType<TController>]: InstanceType<TController>[K] extends RouteActionFunction ? K : never; }];
export type RouteGroup = {
    prefix: string | null;
    middleware: MiddlewareAssignable[] | null;
    name: string | null;
    priority: number | null;
};
export type RouteGroupCallback = string | RouteGroupCallbackAction;
export type RouteGroupCallbackAction = () => void | Promise<void>;
export type SarkicContext = {
    type: "ESCAPE" | "LITERAL" | "PARAMETER" | "SEPARATOR";
    tokens: SarkicToken[];
    braces: string;
    source: string;
    buffer: string;
    regexp: string;
    optional: boolean;
};
export type SarkicParseResult = {
    regexp: RegExp;
    signature: string;
    specificity: number;
};
export type SarkicToken = {
    type: "ESCAPE" | "LITERAL" | "PARAMETER" | "SEPARATOR";
    source: string;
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
//# sourceMappingURL=index.d.ts.map