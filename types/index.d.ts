export * from "#config";
export * from "#core";
export * from "#env";
export * from "#error";
export * from "#facade";
export * from "#mana";
export * from "#middleware";
export * from "#provider";
export * from "#qiwi";
export * from "#request";
export * from "#response";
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
    value: string;
    source: string;
    fallback: string;
    direction: NonNullable<EnvironmentVariableToken["direction"]> | null;
    force: boolean;
    tokens: EnvironmentToken[];
};
export type EnvironmentPlainToken = {
    type: "ESCAPE" | "LITERAL";
    source: string;
    value: string;
};
export type EnvironmentToken = EnvironmentPlainToken | EnvironmentVariableToken;
export type EnvironmentVariableToken = {
    type: "VARIABLE";
    source: string;
    value: string;
    fallback: string | null;
    direction: ("ALTERNATE" | "DEFAULT") | null;
    force: boolean;
};
export type ErrorRenderable<TError extends Error = any> = (error: TError, request: import("#request").Request) => import("#response").Response | null;
export type ErrorTraceEntry = {
    source: ErrorTraceEntrySource;
    function: string;
    file: string;
    line: number;
    column: number;
    span: number;
    anonymous: boolean;
    preview: boolean;
};
export type ErrorTraceEntrySource = {
    index: number;
    lines: string[];
};
export type FiniteAutomatonTransition<TContext extends Object = any, TInput extends unknown = any> = (context: TContext, input: TInput | undefined, previousState: string | null) => string | null | undefined | void;
export type HttpMethod = "ACL" | "BIND" | "CHECKOUT" | "CONNECT" | "COPY" | "DELETE" | "GET" | "HEAD" | "LINK" | "LOCK" | "M-SEARCH" | "MERGE" | "MKACTIVITY" | "MKCALENDAR" | "MKCOL" | "MOVE" | "NOTIFY" | "OPTIONS" | "PATCH" | "POST" | "PROPFIND" | "PROPPATCH" | "PURGE" | "PUT" | "QUERY" | "REBIND" | "REPORT" | "SEARCH" | "SOURCE" | "SUBSCRIBE" | "TRACE" | "UNBIND" | "UNLINK" | "UNLOCK" | "UNSUBSCRIBE";
export type HttpStatusCode = 100 | 101 | 102 | 103 | 200 | 201 | 202 | 203 | 204 | 205 | 206 | 207 | 208 | 226 | 300 | 301 | 302 | 303 | 304 | 305 | 307 | 308 | 400 | 401 | 402 | 403 | 404 | 405 | 406 | 407 | 408 | 409 | 410 | 411 | 412 | 413 | 414 | 415 | 416 | 417 | 418 | 421 | 422 | 423 | 424 | 425 | 426 | 428 | 429 | 431 | 451 | 500 | 501 | 502 | 503 | 504 | 505 | 506 | 507 | 508 | 509 | 510 | 511;
export type ManaAppendToken = {
    type: "APPEND";
    source: string;
    value: ManaLayoutContentTokenValue;
    tab: string;
    priority: number;
    maps: {
        overall: ManaSourceRange;
        params: ManaSourceRange[];
    };
};
export type ManaAssemblerGenerateOptions = {
    mode?: "actual" | "headless" | "virtual" | undefined;
};
export type ManaAssembly = {
    code: string;
    maps?: ManaSourceMap[] | undefined;
};
export type ManaAssemblyBlock = {
    code: string;
    maps?: [start: number, end: number, range: ManaSourceRange, precise?: true | undefined][] | undefined;
};
export type ManaBlockToken = {
    type: "BLOCK";
    source: string;
    value: ManaBlockTokenValue;
    tab: string;
    cap: string | null;
    priority: number;
    scoped?: boolean | undefined;
    tether?: ManaBlockToken[] | undefined;
    maps: {
        overall: ManaSourceRange;
        params?: ManaSourceRange | undefined;
        label?: ManaSourceRange | undefined;
    };
};
export type ManaBlockTokenValue = {
    body: ManaToken[];
    head: ManaCodeSegment[];
    tail: ManaCodeSegment[];
};
export type ManaChunkContext = {
    origin: import("#mana").ManaChunkDirective;
    template: import("#mana").ManaTemplate;
    tab: string;
    cap: string;
    mode: "chain" | "embed" | "wrap";
    breakpoint: RegExp;
    start: number;
    index: number;
    braces: string;
    label: string;
    params: string;
    body: string;
    end: string;
    tokens: ManaToken[];
    tether: ManaBlockToken[];
    directives: import("#mana").ManaDirective[];
    ignore: ManaToken["type"][];
    parameterized: boolean;
    labelled: boolean;
    raw: boolean;
    scope: import("#mana").ManaDirective[][];
};
export type ManaCodeSegment = [placeholder: "c" | "h" | "l" | "p" | "t", interpolation: string];
export type ManaDecorator = (value: any) => string;
export type ManaDirectiveOptions = {
    cap?: string | undefined;
    priority?: number | undefined;
    format?: string | undefined;
    mode?: "chain" | "embed" | "wrap" | undefined;
    directives?: import("#mana").ManaDirective[] | undefined;
    sanitizer?: ManaDecorator | undefined;
    ignore?: ("ESCAPE" | "LITERAL" | "APPEND" | "BLOCK" | "EXPRESSION" | "EXTEND" | "INCLUDE" | "PARENT" | "PHRASE" | "PREPEND" | "SCRIPT" | "SECTION" | "STACK" | "VOID" | "YIELD")[] | undefined;
    safe?: boolean | undefined;
    mute?: boolean | undefined;
    raw?: boolean | undefined;
};
export type ManaEngineOptions = {
    path: string;
};
export type ManaEscapeToken = {
    type: "ESCAPE";
    source: string;
    value: string;
    tab: string;
    priority: number;
};
export type ManaExpressionContext = {
    template: import("#mana").ManaTemplate;
    tab: string;
    cap: string;
    start: number;
    index: number;
    body: string;
    braces: string;
    end: string;
};
export type ManaExpressionToken = {
    type: "EXPRESSION";
    source: string;
    value: string;
    tab: string;
    cap: string;
    priority: number;
    safe: boolean;
    mute: boolean;
    maps: {
        overall: ManaSourceRange;
        body: ManaSourceRange;
    };
};
export type ManaExtendToken = {
    type: "EXTEND";
    source: string;
    value: string[];
    tab: string;
    priority: number;
    maps: {
        overall: ManaSourceRange;
        params: ManaSourceRange[];
    };
};
export type ManaIncludeToken = {
    type: "INCLUDE";
    source: string;
    value: string[];
    tab: string;
    priority: number;
    maps: {
        overall: ManaSourceRange;
        params: ManaSourceRange[];
    };
};
export type ManaLayoutContentTokenValue = {
    params: string[];
    body?: ManaToken[] | undefined;
};
export type ManaLiteralToken = {
    type: "LITERAL";
    source: string;
    value: string;
    priority: number;
};
export type ManaParentToken = {
    type: "PARENT";
    source: string;
    value: string;
    tab: string;
    priority: number;
    maps: {
        overall: ManaSourceRange;
    };
};
export type ManaPhraseToken = {
    type: "PHRASE";
    source: string;
    value: ManaCodeSegment[];
    tab: string;
    priority: number;
    maps: {
        overall: ManaSourceRange;
        params?: ManaSourceRange | undefined;
    };
};
export type ManaPieceContext = {
    tab: string;
    start: number;
    index: number;
    braces: string;
    params: string;
    parameterized: boolean;
};
export type ManaPlainToken = ManaEscapeToken | ManaLiteralToken;
export type ManaPosition = {
    index: number;
    line: number;
    column: number;
};
export type ManaPrependToken = {
    type: "PREPEND";
    source: string;
    value: ManaLayoutContentTokenValue;
    tab: string;
    priority: number;
    maps: {
        overall: ManaSourceRange;
        params: ManaSourceRange[];
    };
};
export type ManaRenderFunction = (options?: ManaRenderOptions | undefined) => string;
export type ManaRenderOptions = {
    data?: Record<string, any> | undefined;
    sections?: Record<string, (string | ManaSectionPlaceholder)[][]> | undefined;
    inserts?: Record<string, string[][]> | undefined;
};
export type ManaScriptContext = {
    tab: string;
    cap: string;
    start: number;
    index: number;
    braces: string;
    body: string;
    end: string;
};
export type ManaScriptToken = {
    type: "SCRIPT";
    source: string;
    value: string | null;
    tab: string;
    cap: string;
    priority: number;
    maps: {
        overall: ManaSourceRange;
        body: ManaSourceRange;
    };
};
export type ManaSectionPlaceholder = {
    __kind__: "parent";
};
export type ManaSectionToken = {
    type: "SECTION";
    source: string;
    value: ManaLayoutContentTokenValue;
    tab: string;
    priority: number;
    maps: {
        overall: ManaSourceRange;
        params: ManaSourceRange[];
    };
};
export type ManaSourceMap = {
    template: ManaSourceRange;
    target: ManaSourceRange;
    precise: boolean;
};
export type ManaSourceRange = {
    start: ManaPosition;
    end: ManaPosition;
};
export type ManaStackToken = {
    type: "STACK";
    source: string;
    value: string;
    tab: string;
    priority: number;
    maps: {
        overall: ManaSourceRange;
        params: ManaSourceRange;
    };
};
export type ManaTemplateOptions = {
    data?: Record<string, any> | undefined;
    tracks?: string[] | undefined;
    sections?: Record<string, (string | ManaSectionPlaceholder)[][]> | undefined;
    inserts?: Record<string, string[][]> | undefined;
    raw?: boolean | undefined;
};
export type ManaToken = ManaAppendToken | ManaBlockToken | ManaExpressionToken | ManaExtendToken | ManaIncludeToken | ManaParentToken | ManaPlainToken | ManaPhraseToken | ManaPrependToken | ManaScriptToken | ManaSectionToken | ManaStackToken | ManaVoidToken | ManaYieldToken;
export type ManaTokenizerOptions = {
    scope?: import("#mana").ManaDirective[][] | undefined;
    ignore?: ("ESCAPE" | "LITERAL" | "APPEND" | "BLOCK" | "EXPRESSION" | "EXTEND" | "INCLUDE" | "PARENT" | "PHRASE" | "PREPEND" | "SCRIPT" | "SECTION" | "STACK" | "VOID" | "YIELD")[] | undefined;
    breakpoint?: RegExp | undefined;
    fallback?: RegExp | undefined;
    bail?: boolean | undefined;
    safe?: boolean | undefined;
};
export type ManaVoidToken = {
    type: "VOID";
    source: string;
    value: string;
    priority: number;
};
export type ManaYieldToken = {
    type: "YIELD";
    source: string;
    value: string[];
    tab: string;
    priority: number;
    maps: {
        overall: ManaSourceRange;
        params: ManaSourceRange[];
    };
};
export type MiddlewareAction = PipelinePipeAction<import("#request").Request, import("#response").Response>;
export type MiddlewareAssignable<TMiddleware extends import("#middleware").Middleware = any> = string | MiddlewareUsable<TMiddleware>;
export type MiddlewareExecutableAbstract<TMiddleware extends import("#middleware").Middleware = any> = [middleware: new (...args: any[]) => TMiddleware, ...args: Parameters<TMiddleware["handle"]> extends [any, any, ...infer IRest] ? IRest : never];
export type MiddlewareExecutableAction = PipelinePipeExecutableAction<import("#request").Request, import("#response").Response, MiddlewareAction>;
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
export type RequestContext = {
    request: import("#request").Request;
    transport: import("node:http").ServerResponse;
    state: RequestContextState;
};
export type RequestContextState = {
    dumped: boolean;
};
export type ResponseOptions = {
    status?: HttpStatusCode | undefined;
    headers?: import("node:http").OutgoingHttpHeaders | undefined;
};
export type RouteAction<TController extends new (...args: any[]) => any = any> = RouteActionFunction | RouteActionTuple<TController>;
export type RouteActionFunction = PipelinePump<import("#request").Request>;
export type RouteActionTuple<TController extends new (...args: any[]) => any = any> = [controller: TController, action: keyof { [K in keyof InstanceType<TController>]: InstanceType<TController>[K] extends RouteActionFunction ? K : never; }];
export type RouteGroup = {
    prefix: string;
    middleware: MiddlewareAssignable[];
    name: string;
    priority?: number | undefined;
};
export type RouteGroupCallback = () => void;
export type RouteOptions = {
    priority?: number | undefined;
    middleware?: MiddlewareAssignable<any>[] | undefined;
    name?: string | null | undefined;
};
export type SanitizeHttpPathOptions = {
    trim?: boolean | undefined;
    decode?: boolean | undefined;
    absolute?: boolean | undefined;
};
export type SarkicContext = {
    type: SarkicParameterToken["type"] | SarkicPlainToken["type"];
    tokens: SarkicToken[];
    index: number;
    braces: string;
    source: string;
    value: string;
    regexp: string;
    optional: boolean;
};
export type SarkicParseResult = {
    pattern: string;
    signature: string;
    specificity: number;
};
export type SarkicParameterToken = {
    type: "PARAMETER";
    source: string;
    value: string;
    regexp: string | null;
    optional: boolean;
};
export type SarkicPlainToken = {
    type: "ESCAPE" | "LITERAL" | "SEPARATOR";
    source: string;
    value: string;
};
export type SarkicToken = SarkicParameterToken | SarkicPlainToken;
export type ServerMessage = {
    method: HttpMethod;
    url: string;
    headers: import("node:http").IncomingHttpHeaders;
    body: Buffer;
};
//# sourceMappingURL=index.d.ts.map