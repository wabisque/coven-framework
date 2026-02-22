export default class ErrorHandler {
    /**
     * @param {*} error
     * @param {Request?} [request = null]
     * @returns {Response}
     */
    render(error: any, request?: Request | null): Response;
    /**
     * @param {*} error
     * @param {Request?} [request = null]
     * @returns {Response}
     */
    handle(error: any, request?: Request | null): Response;
}
import type Request from '#core/Request.js';
import type Response from '#core/Response.js';
//# sourceMappingURL=ErrorHandler.d.ts.map