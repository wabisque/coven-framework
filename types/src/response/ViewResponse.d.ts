export default class ViewResponse extends Response {
    /**
     * @param {ManaView} view
     * @param {HttpStatusCode} [status]
     * @param {OutgoingHttpHeaders} [headers = {}]
     */
    constructor(view: ManaView, status?: HttpStatusCode, headers?: OutgoingHttpHeaders);
}
import { Response } from '#response';
import type { ManaView } from '#mana';
import type { HttpStatusCode } from '#~';
import type { OutgoingHttpHeaders } from 'node:http';
//# sourceMappingURL=ViewResponse.d.ts.map