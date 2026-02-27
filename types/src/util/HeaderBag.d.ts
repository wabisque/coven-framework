/**
 * @import { IncomingHttpHeaders, OutgoingHttpHeaders } from 'node:http';
 */
export default class HeaderBag {
    /**
     * @private
     * @readonly
     * @type {Record<string, string>}
     */
    private static readonly _NORMALIZED_TYPES;
    /**
     * @param {IncomingHttpHeaders} [headers]
     */
    constructor(headers?: IncomingHttpHeaders);
    /**
     * @private
     * @readonly
     * @type {IncomingHttpHeaders}
     */
    private readonly _headers;
    /**
     * @readonly
     * @type {IncomingHttpHeaders}
     */
    readonly get all(): IncomingHttpHeaders;
    /**
     * @readonly
     * @type {string[]}
     */
    readonly get names(): string[];
    /**
     * @param  {[string, ...string[]]} names
     * @returns {Partial<IncomingHttpHeaders>}
     */
    except(names_0: string, ...names: string[]): Partial<IncomingHttpHeaders>;
    /**
     * @template {keyof IncomingHttpHeaders} [TName = keyof IncomingHttpHeaders]
     *
     * @param {TName} name
     * @param {IncomingHttpHeaders[TName]?} [fallback = null]
     * @returns {NonNullable<IncomingHttpHeaders[TName]>?}
     */
    get<TName extends keyof IncomingHttpHeaders = keyof IncomingHttpHeaders>(name: TName, fallback?: IncomingHttpHeaders[TName] | null): NonNullable<IncomingHttpHeaders[TName]> | null;
    /**
     * @param {string} name
     * @returns {boolean}
     */
    has(name: string): boolean;
    /**
     * @param {[string, ...string[]]} types
     * @returns {boolean}
     */
    is(types_0: string, ...types: string[]): boolean;
    /**
     * @param {[string, ...string[]]} names
     * @returns {Partial<IncomingHttpHeaders>}
     */
    only(names_0: string, ...names: string[]): Partial<IncomingHttpHeaders>;
    /**
     * @template {keyof IncomingHttpHeaders & string} [TName = keyof IncomingHttpHeaders & string]
     *
     * @param {TName} name
     * @param {NonNullable<IncomingHttpHeaders[TName]>} value
     * @returns {void}
     */
    set<TName extends keyof IncomingHttpHeaders & string = string>(name: TName, value: NonNullable<IncomingHttpHeaders[TName]>): void;
}
import type { IncomingHttpHeaders } from 'node:http';
//# sourceMappingURL=HeaderBag.d.ts.map