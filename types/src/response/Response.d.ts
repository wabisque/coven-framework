/**
 * @import { OutgoingHttpHeaders } from 'node:http';
 *
 * @import { HttpStatusCode } from '#~';
 */
export default class Response {
    /**
     * @param {Buffer} [body = Buffer.alloc(0)]
     * @param {HttpStatusCode} [status = 200]
     * @param {OutgoingHttpHeaders} [headers = {}]
     */
    constructor(body?: Buffer, status?: HttpStatusCode, headers?: OutgoingHttpHeaders);
    /**
     * @readonly
     * @type {Buffer}
     */
    readonly body: Buffer;
    /**
     * @readonly
     * @type {OutgoingHttpHeaders}
     */
    readonly headers: OutgoingHttpHeaders;
    /**
     * @readonly
     * @type {HttpStatusCode}
     */
    readonly status: HttpStatusCode;
}
import type { OutgoingHttpHeaders } from 'node:http';
import type { HttpStatusCode } from '#~';
//# sourceMappingURL=Response.d.ts.map