export default class JsonResponse extends Response {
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
//# sourceMappingURL=JsonResponse.d.ts.map