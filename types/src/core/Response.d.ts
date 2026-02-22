export default class Response {
    /**
     * @param {*} [body = null]
     * @param {HttpStatusCode} [code = 200]
     * @param {OutgoingHttpHeaders} [headers]
     */
    constructor(body?: any, code?: HttpStatusCode, headers?: OutgoingHttpHeaders);
    /**
     * @readonly
     * @type {HttpStatusCode}
     */
    readonly code: HttpStatusCode;
    /**
     * @private
     * @readonly
     * @type {Buffer}
     */
    private readonly _body;
    /**
     * @private
     * @readonly
     * @type {OutgoingHttpHeaders}
     */
    private readonly _headers;
    /**
     * @readonly
     * @type {Buffer}
     */
    readonly get body(): Buffer;
    /**
     * @readonly
     * @type {OutgoingHttpHeaders}
     */
    readonly get headers(): OutgoingHttpHeaders;
}
import type { HttpStatusCode } from '#~/index.js';
import type { OutgoingHttpHeaders } from 'node:http';
//# sourceMappingURL=Response.d.ts.map