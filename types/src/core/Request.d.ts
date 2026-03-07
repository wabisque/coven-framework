export default class Request {
    /**
     *
     * @param {Application} app
     * @param {ServerMessage} message
     * @param {RouteMatch?} [route = null]
     */
    constructor(app: Application, message: ServerMessage, route?: RouteMatch | null);
    /**
     * @readonly
     * @type {Application}
     */
    readonly app: Application;
    /**
     * @readonly
     * @type {DataBag}
     */
    readonly cache: DataBag;
    /**
     * @readonly
     * @type {Readonly<IncomingHttpHeaders>}
     */
    readonly headers: Readonly<IncomingHttpHeaders>;
    /**
     * @readonly
     * @type {DataBag}
     */
    readonly input: DataBag;
    /**
     * @readonly
     * @type {HttpMethod}
     */
    readonly method: HttpMethod;
    /**
     * @readonly
     * @type {DataBag}
     */
    readonly params: DataBag;
    /**
     * @readonly
     * @type {string}
     */
    readonly path: string;
    /**
     * @readonly
     * @type {DataBag}
     */
    readonly query: DataBag;
    /**
     * @readonly
     * @type {RouteMatch | null}
     */
    readonly route: RouteMatch | null;
    /**
     * @readonly
     * @type {string}
     */
    readonly search: string;
    /**
     * @readonly
     * @type {string}
     */
    readonly url: string;
    /**
     * @private
     * @readonly
     * @type {Readonly<Buffer>}
     */
    private readonly body;
    /**
     * @readonly
     * @type {string}
     */
    readonly get content(): string;
    /**
     * @readonly
     * @type {BufferEncoding}
     */
    readonly get encoding(): BufferEncoding;
    /**
     * @readonly
     * @returns {Record<string, *>}
     */
    readonly all(): Record<string, any>;
    /**
     * @param  {[key: string, ...others: string[]]} keys
     * @returns {Record<string, *>}
     */
    except(key: string, ...others: string[]): Record<string, any>;
    /**
     * @param {string} key
     * @param {*} fallback
     * @returns {*}
     */
    get(key: string, fallback?: any): any;
    /**
     * @param {string} key
     * @returns {boolean}
     */
    has(key: string): boolean;
    /**
     * @param  {[key: string, ...others: string[]]} keys
     * @returns {Record<string, *>}
     */
    only(key: string, ...others: string[]): Record<string, any>;
}
import type Application from '#core/Application.js';
import DataBag from '#util/DataBag.js';
import type { IncomingHttpHeaders } from 'node:http';
import type { HttpMethod } from '#~/index.js';
import type RouteMatch from '#routing/RouteMatch.js';
import type { ServerMessage } from '#~/index.js';
//# sourceMappingURL=Request.d.ts.map