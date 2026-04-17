/**
 * @template {import('#util').Container} [TContainer = *]
 * @template {Object} [TValue = *]
 *
 * @typedef ContainerBinding
 * @property {ContainerBindingFactory<TContainer, TValue> | (new (...args: *[]) => TValue)} concrete
 * @property {boolean} shared
 */

/**
 * @template {import('#util').Container} [TContainer = *]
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
 * @typedef EnvironmentContext
 * @property {EnvironmentToken['type']} type
 * @property {string} value
 * @property {string} source
 * @property {string} fallback
 * @property {NonNullable<EnvironmentVariableToken['direction']>?} direction
 * @property {boolean} force
 * @property {EnvironmentToken[]} tokens
 */

/**
 * @typedef EnvironmentPlainToken
 * @property {'ESCAPE' | 'LITERAL'} type
 * @property {string} source
 * @property {string} value
 */

/**
 * @typedef {EnvironmentPlainToken | EnvironmentVariableToken} EnvironmentToken
 */

/**
 * @typedef EnvironmentVariableToken
 * @property {'VARIABLE'} type
 * @property {string} source
 * @property {string} value
 * @property {string?} fallback
 * @property {('ALTERNATE' | 'DEFAULT')?} direction
 * @property {boolean} force
 */

/**
 * @template {Error} [TError = *]
 * 
 * @callback ErrorRenderable
 * @param {TError} error
 * @param {import('#request').Request} request
 * @returns {import('#response').Response | null}
 */

/**
 * @typedef ErrorTraceEntry
 * @property {ErrorTraceEntrySource} source
 * @property {string} function
 * @property {string} file
 * @property {number} line
 * @property {number} column
 * @property {number} span
 * @property {boolean} anonymous
 * @property {boolean} preview
 */

/**
 * @typedef ErrorTraceEntrySource
 * @property {number} index
 * @property {string[]} lines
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
 * @typedef ManaAppendToken
 * @property {'APPEND'} type
 * @property {string} source
 * @property {ManaLayoutContentTokenValue} value
 * @property {string} tab
 * @property {number} priority
 * @property {Object} maps
 * @property {ManaSourceRange} maps.overall
 * @property {ManaSourceRange[]} maps.params
 */

/**
 * @typedef ManaAssemblerGenerateOptions
 * @property {'actual' | 'headless' | 'virtual'} [mode]
 */

/**
 * @typedef ManaAssembly
 * @property {string} code
 * @property {ManaSourceMap[]} [maps]
 */

/**
 * @typedef ManaAssemblyBlock
 * @property {string} code
 * @property {[start: number, end: number, range: ManaSourceRange, precise?: true][]} [maps]
 */

/**
 * @typedef ManaBlockToken
 * @property {'BLOCK'} type
 * @property {string} source
 * @property {ManaBlockTokenValue} value
 * @property {string} tab
 * @property {string?} cap
 * @property {number} priority
 * @property {boolean} [scoped]
 * @property {ManaBlockToken[]} [tether]
 * @property {Object} maps
 * @property {ManaSourceRange} maps.overall
 * @property {ManaSourceRange} [maps.params]
 * @property {ManaSourceRange} [maps.label]
 */

/**
 * @typedef ManaBlockTokenValue
 * @property {ManaToken[]} body
 * @property {ManaCodeSegment[]} head
 * @property {ManaCodeSegment[]} tail
 */

/**
 * @typedef ManaChunkContext
 * @property {import('#mana').ManaChunkDirective} origin
 * @property {import('#mana').ManaTemplate} template
 * @property {string} tab
 * @property {string} cap
 * @property {'chain' | 'embed' | 'wrap'} mode
 * @property {RegExp} breakpoint
 * @property {number} start
 * @property {number} index
 * @property {string} braces
 * @property {string} label
 * @property {string} params
 * @property {string} body
 * @property {string} end
 * @property {ManaToken[]} tokens
 * @property {ManaBlockToken[]} tether
 * @property {import('#mana').ManaDirective[]} directives
 * @property {ManaToken['type'][]} ignore
 * @property {boolean} parameterized
 * @property {boolean} labelled
 * @property {boolean} raw
 * @property {import('#mana').ManaDirective[][]} scope
 */

/**
 * @typedef {[placeholder: 'c' | 'h' | 'l' | 'p' | 't', interpolation: string]} ManaCodeSegment
 */

/**
 * @callback ManaDecorator
 * @param {*} value
 * @returns {string}
 */

/**
 * @typedef ManaDirectiveOptions
 * @property {string} [cap]
 * @property {number} [priority]
 * @property {string} [format]
 * @property {'chain' | 'embed' | 'wrap'} [mode]
 * @property {import('#mana').ManaDirective[]} [directives]
 * @property {ManaDecorator} [sanitizer]
 * @property {ManaToken['type'][]} [ignore]
 * @property {boolean} [safe]
 * @property {boolean} [mute]
 * @property {boolean} [raw]
 */

/**
 * @typedef ManaEngineOptions
 * @property {string} path
 */

/**
 * @typedef ManaEscapeToken
 * @property {'ESCAPE'} type
 * @property {string} source
 * @property {string} value
 * @property {string} tab
 * @property {number} priority
 */

/**
 * @typedef ManaExpressionContext
 * @property {import('#mana').ManaTemplate} template
 * @property {string} tab
 * @property {string} cap
 * @property {number} start
 * @property {number} index
 * @property {string} body
 * @property {string} braces
 * @property {string} end
 */

/**
 * @typedef ManaExpressionToken
 * @property {'EXPRESSION'} type
 * @property {string} source
 * @property {string} value
 * @property {string} tab
 * @property {string} cap
 * @property {number} priority
 * @property {boolean} safe
 * @property {boolean} mute
 * @property {Object} maps
 * @property {ManaSourceRange} maps.overall
 * @property {ManaSourceRange} maps.body
 */

/**
 * @typedef ManaExtendToken
 * @property {'EXTEND'} type
 * @property {string} source
 * @property {string[]} value
 * @property {string} tab
 * @property {number} priority
 * @property {Object} maps
 * @property {ManaSourceRange} maps.overall
 * @property {ManaSourceRange[]} maps.params
 */

/**
 * @typedef ManaIncludeToken
 * @property {'INCLUDE'} type
 * @property {string} source
 * @property {string[]} value
 * @property {string} tab
 * @property {number} priority
 * @property {Object} maps
 * @property {ManaSourceRange} maps.overall
 * @property {ManaSourceRange[]} maps.params
 */

/**
 * @typedef ManaLayoutContentTokenValue
 * @property {string[]} params
 * @property {ManaToken[]} [body]
 */

/**
 * @typedef ManaLiteralToken
 * @property {'LITERAL'} type
 * @property {string} source
 * @property {string} value
 * @property {number} priority
 */

/**
 * @typedef ManaParentToken
 * @property {'PARENT'} type
 * @property {string} source
 * @property {string} value
 * @property {string} tab
 * @property {number} priority
 * @property {Object} maps
 * @property {ManaSourceRange} maps.overall
 */

/**
 * @typedef ManaPhraseToken
 * @property {'PHRASE'} type
 * @property {string} source
 * @property {ManaCodeSegment[]} value
 * @property {string} tab
 * @property {number} priority
 * @property {Object} maps
 * @property {ManaSourceRange} maps.overall
 * @property {ManaSourceRange} [maps.params]
 */

/**
 * @typedef ManaPieceContext
 * @property {string} tab
 * @property {number} start
 * @property {number} index
 * @property {string} braces
 * @property {string} params
 * @property {boolean} parameterized
 */

/**
 * @typedef {ManaEscapeToken | ManaLiteralToken} ManaPlainToken
 */

/**
 * @typedef ManaPosition
 * @property {number} index
 * @property {number} line
 * @property {number} column
 */

/**
 * @typedef ManaPrependToken
 * @property {'PREPEND'} type
 * @property {string} source
 * @property {ManaLayoutContentTokenValue} value
 * @property {string} tab
 * @property {number} priority
 * @property {Object} maps
 * @property {ManaSourceRange} maps.overall
 * @property {ManaSourceRange[]} maps.params
 */

/**
 * @callback ManaRenderFunction
 * @param {ManaRenderOptions} [options]
 * @returns {string}
 */

/**
 * @typedef ManaRenderOptions
 * @property {Record<string, *>} [data]
 * @property {Record<string, (string | ManaSectionPlaceholder)[][]>} [sections]
 * @property {Record<string, string[][]>} [inserts]
 */

/**
 * @typedef ManaScriptContext
 * @property {string} tab
 * @property {string} cap
 * @property {number} start
 * @property {number} index
 * @property {string} braces
 * @property {string} body
 * @property {string} end
 */

/**
 * @typedef ManaScriptToken
 * @property {'SCRIPT'} type
 * @property {string} source
 * @property {string?} value
 * @property {string} tab
 * @property {string} cap
 * @property {number} priority
 * @property {Object} maps
 * @property {ManaSourceRange} maps.overall
 * @property {ManaSourceRange} maps.body
 */

/**
 * @typedef ManaSectionPlaceholder
 * @property {'parent'} __kind__
 */

/**
 * @typedef ManaSectionToken
 * @property {'SECTION'} type
 * @property {string} source
 * @property {ManaLayoutContentTokenValue} value
 * @property {string} tab
 * @property {number} priority
 * @property {Object} maps
 * @property {ManaSourceRange} maps.overall
 * @property {ManaSourceRange[]} maps.params
 */

/**
 * @typedef ManaSourceMap
 * @property {ManaSourceRange} template
 * @property {ManaSourceRange} target
 * @property {boolean} precise
 */

/**
 * @typedef ManaSourceRange
 * @property {ManaPosition} start
 * @property {ManaPosition} end
 */

/**
 * @typedef ManaStackToken
 * @property {'STACK'} type
 * @property {string} source
 * @property {string} value
 * @property {string} tab
 * @property {number} priority
 * @property {Object} maps
 * @property {ManaSourceRange} maps.overall
 * @property {ManaSourceRange} maps.params
 */

/**
 * @typedef ManaTemplateOptions
 * @property {Record<string, *>} [data]
 * @property {string[]} [tracks]
 * @property {Record<string, (string | ManaSectionPlaceholder)[][]>} [sections]
 * @property {Record<string, string[][]>} [inserts]
 * @property {boolean} [raw]
 */

/**
 * @typedef {ManaAppendToken | ManaBlockToken | ManaExpressionToken | ManaExtendToken | ManaIncludeToken | ManaParentToken | ManaPlainToken | ManaPhraseToken | ManaPrependToken | ManaScriptToken | ManaSectionToken | ManaStackToken | ManaVoidToken | ManaYieldToken } ManaToken
 */

/**
 * @typedef ManaTokenizerOptions
 * @property {import('#mana').ManaDirective[][]} [scope]
 * @property {ManaToken['type'][]} [ignore]
 * @property {RegExp} [breakpoint]
 * @property {RegExp} [fallback]
 * @property {boolean} [bail]
 * @property {boolean} [safe]
 */

/**
 * @typedef ManaVoidToken
 * @property {'VOID'} type
 * @property {string} source
 * @property {string} value
 * @property {number} priority
 */

/**
 * @typedef ManaYieldToken
 * @property {'YIELD'} type
 * @property {string} source
 * @property {string[]} value
 * @property {string} tab
 * @property {number} priority
 * @property {Object} maps
 * @property {ManaSourceRange} maps.overall
 * @property {ManaSourceRange[]} maps.params
 */

/**
 * @typedef {PipelinePipeAction<import('#request').Request, import('#response').Response>} MiddlewareAction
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
 * @typedef {PipelinePipeExecutableAction<import('#request').Request, import('#response').Response, MiddlewareAction>} MiddlewareExecutableAction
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
 * @typedef QiwiToken
 * @property {string} source
 * @property {string[]} key
 * @property {string} value
 */

/**
 * @typedef RequestContext
 * @property {import('#request').Request} request
 * @property {import('node:http').ServerResponse} transport
 * @property {RequestContextState} state
 */

/**
 * @typedef RequestContextState
 * @property {boolean} dumped
 */

/**
 * @typedef ResponseOptions
 * @property {HttpStatusCode} [status]
 * @property {import('node:http').OutgoingHttpHeaders} [headers]
 */

/**
 * @template {new (...args: *[]) => *} [TController = *]
 *
 * @typedef {RouteActionFunction | RouteActionTuple<TController>} RouteAction
 */

/**
 * @typedef {PipelinePump<import('#request').Request>} RouteActionFunction
 */

/**
 * @template {new (...args: *[]) => *} [TController = *]
 *
 * @typedef {[controller: TController, action: keyof {[K in keyof InstanceType<TController>]: InstanceType<TController>[K] extends RouteActionFunction ? K : never}]} RouteActionTuple
 */

/**
 * @typedef RouteGroup
 * @property {string} prefix
 * @property {MiddlewareAssignable[]} middleware
 * @property {string} name
 * @property {number} [priority]
 */

/**
 * @callback RouteGroupCallback
 * @returns {void}
 */

/**
 * @typedef RouteOptions
 * @property {number} [priority]
 * @property {MiddlewareAssignable[]} [middleware]
 * @property {string?} [name]
 */

/**
 * @typedef SanitizeHttpPathOptions
 * @property {boolean} [trim]
 * @property {boolean} [decode]
 * @property {boolean} [absolute]
 */

/**
 * @typedef SarkicContext
 * @property {SarkicParameterToken['type'] | SarkicPlainToken['type']} type
 * @property {SarkicToken[]} tokens
 * @property {number} index
 * @property {string} braces
 * @property {string} source
 * @property {string} value
 * @property {string} regexp
 * @property {boolean} optional
 */

/**
 * @typedef SarkicParseResult
 * @property {string} pattern
 * @property {string} signature
 * @property {number} specificity
 */

/**
 * @typedef SarkicParameterToken
 * @property {'PARAMETER'} type
 * @property {string} source
 * @property {string} value
 * @property {string?} regexp
 * @property {boolean} optional
 */

/**
 * @typedef SarkicPlainToken
 * @property {'ESCAPE' | 'LITERAL' | 'SEPARATOR'} type
 * @property {string} source
 * @property {string} value
 */

/**
 * @typedef {SarkicParameterToken | SarkicPlainToken} SarkicToken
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
export * from '#qiwi';
export * from '#request';
export * from '#response';
export * from '#routing';
export * from '#sarkic';
export * from '#server';
export * from '#util';
