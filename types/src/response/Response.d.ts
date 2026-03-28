/**
 * @import { OutgoingHttpHeaders } from 'node:http';
 * @import { HttpStatusCode, ResponseOptions } from '#~';
 */
export default class Response {
    /**
     * @param {Buffer} [body = Buffer.alloc(0)]
     * @param {ResponseOptions} [options = {}]
     */
    constructor(body?: Buffer, options?: ResponseOptions);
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
import type { ResponseOptions } from '#~';
//# sourceMappingURL=Response.d.ts.map