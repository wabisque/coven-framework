export default class Response {
    /**
     * @param {Buffer} [body = Buffer.alloc(0)]
     * @param {HttpStatusCode} [status = 200]
     * @param {OutgoingHttpHeaders} [headers = {}]
     */
    constructor(body?: Buffer, status?: HttpStatusCode, headers?: OutgoingHttpHeaders);
    /**
     * @private
     * @readonly
     * @type {Readonly<Buffer>}
     */
    private readonly body;
    /**
     * @readonly
     * @type {HttpStatusCode}
     */
    readonly status: HttpStatusCode;
    /**
     * @private
     * @readonly
     * @type {OutgoingHttpHeaders}
     */
    private readonly _headers;
    /**
     * @readonly
     * @type {OutgoingHttpHeaders}
     */
    readonly get headers(): OutgoingHttpHeaders;
    /**
     * @param {string} name
     * @returns {OutgoingHttpHeader?}
     */
    getHeader(name: string): OutgoingHttpHeader | null;
    /**
     * @param  {[name: string, ...others: string[]]} names
     * @returns {void}
     */
    removeHeaders(name: string, ...others: string[]): void;
    /**
     * @param {string} name
     * @param {[value: string | number, ...others: (string | number)[]]} values
     * @returns {void}
     */
    setHeader(name: string, value: string | number, ...others: (string | number)[]): void;
}
import type { HttpStatusCode } from '#~';
import type { OutgoingHttpHeaders } from 'node:http';
import type { OutgoingHttpHeader } from 'node:http';
//# sourceMappingURL=Response.d.ts.map