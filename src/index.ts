import type { IncomingHttpHeaders, OutgoingHttpHeaders, ServerResponse } from 'node:http';
import type { ManaChunkDirective, ManaDirective, ManaTemplate } from '#mana';
import type { Middleware } from '#middleware';
import type { Request } from '#request';
import type { Response } from '#response';
import type { Container } from '#util';

export interface ContainerBinding<TContainer extends Container = any, TAbstract extends new (...args: any[]) => any = any> {
  concrete: ContainerBindingFactory<TContainer, TAbstract> | TAbstract,
  shared: boolean,
}

export type ContainerBindingFactory<TContainer extends Container = any, TAbstract extends new (...args: any[]) => any = any> = (container: TContainer, ...args: Partial<ConstructorParameters<TAbstract>>) => InstanceType<TAbstract>;

export interface Dependable<TDependable extends new (...args: any[]) => any> {
  new: TDependable,
  __dependencies__: { [K in keyof ConstructorParameters<TDependable>]: (new (...args: any[]) => ConstructorParameters<TDependable>[K]) | (() => ConstructorParameters<TDependable>[K]) | undefined }
}

export interface EnvironmentContext {
  type: EnvironmentToken['type'],
  value: string,
  source: string,
  fallback: string,
  direction: EnvironmentVariableToken['direction'],
  force: boolean,
  tokens: EnvironmentToken[],
}

export interface EnvironmentPlainToken {
  type: 'ESCAPE' | 'LITERAL',
  source: string,
  value: string,
}

export type EnvironmentToken = EnvironmentPlainToken | EnvironmentVariableToken;

export interface EnvironmentVariableToken {
  type: 'VARIABLE',
  source: string,
  value: string,
  fallback: string | null,
  direction: 'ALTERNATE' | 'DEFAULT' | null,
  force: boolean,
}

export type ErrorRenderable<TError extends Error = any> = (error: TError, request: Request) => Response | null;

export interface ErrorTraceEntry {
  source: ErrorTraceEntrySource,
  function: string,
  file: string,
  line: number,
  column: number,
  span: number,
  anonymous: boolean,
  preview: boolean,
}

export interface ErrorTraceEntrySource {
  index: number,
  lines: string[],
}

export type FiniteAutomatonTransition<TContext extends Object = any, TInput = any> = (context: TContext, input: TInput | undefined, previousState: string | null) => string | null | undefined | void;

export type HttpMethod = 'ACL' | 'BIND' | 'CHECKOUT' | 'CONNECT' | 'COPY' | 'DELETE' | 'GET' | 'HEAD' | 'LINK' | 'LOCK' | 'M-SEARCH' | 'MERGE' | 'MKACTIVITY' | 'MKCALENDAR' | 'MKCOL' | 'MOVE' | 'NOTIFY' | 'OPTIONS' | 'PATCH' | 'POST' | 'PROPFIND' | 'PROPPATCH' | 'PURGE' | 'PUT' | 'QUERY' | 'REBIND' | 'REPORT' | 'SEARCH' | 'SOURCE' | 'SUBSCRIBE' | 'TRACE' | 'UNBIND' | 'UNLINK' | 'UNLOCK' | 'UNSUBSCRIBE';

export type HttpStatusCode = 100 | 101 | 102 | 103 | 200 | 201 | 202 | 203 | 204 | 205 | 206 | 207 | 208 | 226 | 300 | 301 | 302 | 303 | 304 | 305 | 307 | 308 | 400 | 401 | 402 | 403 | 404 | 405 | 406 | 407 | 408 | 409 | 410 | 411 | 412 | 413 | 414 | 415 | 416 | 417 | 418 | 421 | 422 | 423 | 424 | 425 | 426 | 428 | 429 | 431 | 451 | 500 | 501 | 502 | 503 | 504 | 505 | 506 | 507 | 508 | 509 | 510 | 511;

export interface ManaAppendToken {
  type: 'APPEND',
  source: string,
  value: ManaLayoutContentTokenValue,
  tab: string,
  priority: number,
  maps: {
    overall: ManaSourceRange,
    params: ManaSourceRange[],
  },
}

export interface ManaAssemblerGenerateOptions {
  mode?: 'actual' | 'headless' | 'virtual',
}

export interface ManaAssembly {
  code: string,
  maps?: ManaSourceMap[],
}

export interface ManaAssemblyBlock {
  code: string,
  maps?: [start: number, end: number, range: ManaSourceRange, precise?: true][],
}

export interface ManaBlockToken {
  type: 'BLOCK',
  source: string,
  value: ManaBlockTokenValue,
  tab: string,
  cap: string,
  priority: number,
  scoped: boolean,
  tether?: ManaBlockToken[],
  maps: {
    overall: ManaSourceRange,
    params?: ManaSourceRange,
    label?: ManaSourceRange,
  },
}

export interface ManaBlockTokenValue {
  body: ManaToken[],
  head: ManaCodeSegment[],
  tail: ManaCodeSegment[],
}

export interface ManaChunkContext {
  origin: ManaChunkDirective,
  template: ManaTemplate,
  tab: string,
  cap: string,
  mode: 'chain' | 'embed' | 'wrap',
  breakpoint: RegExp,
  start: number,
  index: number,
  braces: string,
  label: string,
  params: string,
  body: string,
  end: string,
  tokens: ManaToken[],
  tether: ManaBlockToken[],
  directives: ManaDirective[],
  ignore: ManaToken['type'][],
  parameterized: boolean,
  labelled: boolean,
  raw: boolean,
  scope: ManaDirective[][],
}

export type ManaCodeSegment = [placeholder: 'c' | 'h' | 'l' | 'p' | 't', value: string];

export interface ManaDirectiveOptions {
  cap?: string,
  priority?: number,
  format?: string,
  mode?: 'chain' | 'embed' | 'wrap',
  directives?: ManaDirective[],
  ignore?: ManaToken['type'][],
  safe?: boolean,
  mute?: boolean,
  raw?: boolean,
}

export interface ManaEngineOptions {
  path: string,
}

export interface ManaEscapeToken {
  type: 'ESCAPE',
  source: string,
  value: string,
  tab: string,
  priority: number,
}

export interface ManaExpressionContext {
  template: ManaTemplate,
  tab: string,
  cap: string,
  start: number,
  index: number,
  body: string,
  braces: string,
  end: string,
}

export interface ManaExpressionToken {
  type: 'EXPRESSION',
  source: string,
  value: string,
  tab: string,
  cap: string,
  priority: number,
  safe: boolean,
  mute: boolean,
  maps: {
    overall: ManaSourceRange,
    body: ManaSourceRange,
  },
}

export interface ManaExtendToken {
  type: 'EXTEND',
  source: string,
  value: string[],
  tab: string,
  priority: number,
  maps: {
    overall: ManaSourceRange,
    params: ManaSourceRange[],
  },
}

export interface ManaIncludeToken {
  type: 'INCLUDE',
  source: string,
  value: string[],
  tab: string,
  priority: number,
  maps: {
    overall: ManaSourceRange,
    params: ManaSourceRange[],
  },
}

export interface ManaLayoutContentTokenValue {
  params: string[],
  body?: ManaToken[],
}

export interface ManaLiteralToken {
  type: 'LITERAL',
  source: string,
  value: string,
  priority: number,
}

export interface ManaParentToken {
  type: 'PARENT',
  source: string,
  value: string,
  tab: string,
  priority: number,
  maps: {
    overall: ManaSourceRange,
  },
}

export interface ManaPhraseToken {
  type: 'PHRASE',
  source: string,
  value: ManaCodeSegment[],
  tab: string,
  priority: number,
  maps: {
    overall: ManaSourceRange,
    params?: ManaSourceRange,
  },
}

export interface ManaPieceContext {
  tab: string,
  start: number,
  index: number,
  braces: string,
  params: string,
  parameterized: boolean,
}

export type ManaPlainToken = ManaEscapeToken | ManaLiteralToken;

export interface ManaPosition {
  index: number,
  line: number,
  column: number,
}

export interface ManaPrependToken {
  type: 'PREPEND',
  source: string,
  value: ManaLayoutContentTokenValue,
  tab: string,
  priority: number,
  maps: {
    overall: ManaSourceRange,
    params: ManaSourceRange[],
  },
}

export type ManaRenderFunction = (options?: ManaRenderOptions) => string;

export interface ManaRenderOptions {
  data?: Record<string, any>,
  sections?: Record<string, (string | ManaSectionPlaceholder)[][]>,
  inserts?: Record<string, string[][]>,
}

export interface ManaScriptContext {
  tab: string,
  cap: string,
  start: number,
  index: number,
  braces: string,
  body: string,
  end: string,
}

export interface ManaScriptToken {
  type: 'SCRIPT',
  source: string,
  value: string | null,
  tab: string,
  cap: string,
  priority: number,
  maps: {
    overall: ManaSourceRange,
    body: ManaSourceRange,
  },
}

export interface ManaSectionPlaceholder {
  __kind__: 'parent',
}

export interface ManaSectionToken {
  type: 'SECTION',
  source: string,
  value: ManaLayoutContentTokenValue,
  tab: string,
  priority: number,
  maps: {
    overall: ManaSourceRange,
    params: ManaSourceRange[],
  },
}

export interface ManaSourceMap {
  template: ManaSourceRange,
  target: ManaSourceRange,
  precise: boolean,
}

export interface ManaSourceRange {
  start: ManaPosition,
  end: ManaPosition,
}

export interface ManaStackToken {
  type: 'STACK',
  source: string,
  value: string,
  tab: string,
  priority: number,
  maps: {
    overall: ManaSourceRange,
    params: ManaSourceRange,
  },
}

export interface ManaTemplateOptions {
  data?: Record<string, any>,
  tracks?: string[],
  sections?: Record<string, (string | ManaSectionPlaceholder)[][]>,
  inserts?: Record<string, string[][]>,
  raw?: boolean,
}

export type ManaToken = ManaAppendToken | ManaBlockToken | ManaExpressionToken | ManaExtendToken | ManaIncludeToken | ManaParentToken | ManaPlainToken | ManaPhraseToken | ManaPrependToken | ManaScriptToken | ManaSectionToken | ManaStackToken | ManaVoidToken | ManaYieldToken;

export interface ManaTokenizerOptions {
  scope?: ManaDirective[][],
  ignore?: ManaToken['type'][],
  breakpoint?: RegExp,
  fallback?: RegExp,
  bail?: boolean,
  safe?: boolean,
}

export interface ManaVoidToken {
  type: 'VOID',
  source: string,
  value: string,
  priority: number,
}

export interface ManaYieldToken {
  type: 'YIELD',
  source: string,
  value: string[],
  tab: string,
  priority: number,
  maps: {
    overall: ManaSourceRange,
    params: ManaSourceRange[],
  },
}

export type MiddlewareAction = PipelinePipeAction<Request, Response>;

export type MiddlewareAssignable<TMiddleware extends Middleware = any> = string | MiddlewareUsable<TMiddleware>;

export type MiddlewareExecutableAbstract<TMiddleware extends Middleware = any> = [middleware: new (...args: any[]) => TMiddleware, ...args: Parameters<TMiddleware['handle']> extends [any, any, ...infer IRest] ? IRest : never];

export type MiddlewareExecutableAction = PipelinePipeExecutableAction<Request, Response, MiddlewareAction>;

export type MiddlewareUsable<TMiddleware extends Middleware = any> = typeof Middleware | MiddlewareAction | MiddlewareExecutableAbstract<TMiddleware> | MiddlewareExecutableAction

export type PipelineAdvance<TOutput = any> = () => Promise<TOutput>;

export type PipelinePipe<TInput = any, TOutput = any> = PipelinePipeAction<TInput, TOutput> | PipelinePipeEntity<TInput, TOutput> | PipelinePipeExecutable<TInput, TOutput>;

export type PipelinePipeAction<TInput = any, TOutput = any> = ((input: TInput, next: PipelineAdvance<TOutput>, ...args: any[] | never) => TOutput) | ((input: TInput, next: PipelineAdvance<TOutput>, ...args: any[] | never) => Promise<TOutput>);

export interface PipelinePipeEntity<TInput = any, TOutput = any> {
  handle: PipelinePipeAction<TInput, TOutput>,
}

export type PipelinePipeExecutable<TInput = any, TOutput = any> = PipelinePipeExecutableAction<TInput, TOutput> | PipelinePipeExecutableEntity<TInput, TOutput>;

export type PipelinePipeExecutableAction<TInput = any, TOutput = any, TAction extends PipelinePipeAction<TInput, TOutput> = PipelinePipeAction<TInput, TOutput>> = [pipe: TAction, ...args: Parameters<TAction> extends [any, any, ...infer IRest] ? IRest : never];

export type PipelinePipeExecutableEntity<TInput = any, TOutput = any, TEntity extends PipelinePipeEntity<TInput, TOutput> = PipelinePipeEntity<TInput, TOutput>> = [pipe: TEntity, ...args: Parameters<TEntity['handle']> extends [any, any, ...infer IRest] ? IRest : never]

export type PipelinePump<TInput = any, TOutput = any> = ((input: TInput) => TOutput) | ((input: TInput) => Promise<TOutput>);

export interface QiwiToken {
  source: string,
  key: string[],
  value: string,
}

export interface RequestContext {
  request: Request,
  transport: ServerResponse,
  state: RequestContextState,
}

export interface RequestContextState {
  dumped: boolean,
}

export interface ResponseOptions {
  status?: HttpStatusCode,
  headers?: OutgoingHttpHeaders,
}

export type RouteAction<TController extends new (...args: any[]) => any = any> = RouteActionFunction | RouteActionTuple<TController>;

export type RouteActionFunction = PipelinePump<Request>;

export type RouteActionTuple<TController extends new (...args: any[]) => any = any> = [controller: TController, action: keyof { [K in keyof InstanceType<TController>]: InstanceType<TController>[K] extends RouteActionFunction ? K : never }];

export interface RouteGroup {
  prefix: string,
  middleware: MiddlewareAssignable[],
  name: string,
  priority?: number,
}

export type RouteGroupCallback = () => void;

export interface RouteOptions {
  priority?: number,
  middleware?: MiddlewareAssignable[],
  name?: string | null,
}

export interface SanitizeHttpPathOptions {
  trim?: boolean,
  decode?: boolean,
  absolute?: boolean,
}

export interface SarkicContext {
  type: SarkicToken['type'],
  tokens: SarkicToken[],
  index: number,
  braces: string,
  source: string,
  value: string,
  regexp: string,
  optional: boolean,
}

export interface SarkicParseResult {
  pattern: string,
  signature: string,
  specificity: number,
}

export interface SarkicParameterToken {
  type: 'PARAMETER',
  source: string,
  value: string,
  regexp: string | null,
  optional: boolean
}

export interface SarkicPlainToken {
  type: 'ESCAPE' | 'LITERAL' | 'SEPARATOR',
  source: string,
  value: string,
}

export type SarkicToken = SarkicParameterToken | SarkicPlainToken;

export interface ServerMessage {
  method: HttpMethod,
  url: string,
  headers: IncomingHttpHeaders,
  body: Buffer,
}

export * from '#config';
export * from '#core';
export * from '#env';
export * from '#error';
export * from '#facade';
export * from '#mana';
export * from '#middleware';
export * from '#provider';
export * from '#qiwi';
export * from '#request';
export * from '#response';
export * from '#routing';
export * from '#sarkic';
export * from '#server';
export * from '#util';
