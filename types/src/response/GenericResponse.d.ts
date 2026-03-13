export default class GenericResponse extends Response {
    /**
     * @param {*} [data = null]
     * @param {HttpStatusCode} [status]
     * @param {OutgoingHttpHeaders} [headers = {}]
     */
    constructor(data?: any, status?: HttpStatusCode, headers?: OutgoingHttpHeaders);
}
import { Response } from "#response";
import type { HttpStatusCode } from '#~';
import type { OutgoingHttpHeaders } from 'node:http';
//# sourceMappingURL=GenericResponse.d.ts.map