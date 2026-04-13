export default class Response {
    /**
     * @overload
     * @param {ResponseOptions} options
     * @returns {Response}
     *
     * @overload
     * @param {Buffer | Readable} [body = Buffer.alloc(0)]
     * @param {ResponseOptions} [options = {}]
     * @returns {Response}
     *
     * @param {[Buffer | Readable | ResponseOptions | undefined, _?: ResponseOptions ]} args
     */
    constructor(options: ResponseOptions);
    /**
     * @overload
     * @param {ResponseOptions} options
     * @returns {Response}
     *
     * @overload
     * @param {Buffer | Readable} [body = Buffer.alloc(0)]
     * @param {ResponseOptions} [options = {}]
     * @returns {Response}
     *
     * @param {[Buffer | Readable | ResponseOptions | undefined, _?: ResponseOptions ]} args
     */
    constructor(body?: Readable | Buffer<ArrayBufferLike> | undefined, options?: ResponseOptions | undefined);
    /**
     * @readonly
     * @type {Buffer | Readable}
     */
    readonly body: Buffer | Readable;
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
import { Readable } from 'node:stream';
import type { OutgoingHttpHeaders } from 'node:http';
import type { HttpStatusCode } from '#~';
import type { ResponseOptions } from '#~';
//# sourceMappingURL=Response.d.ts.map