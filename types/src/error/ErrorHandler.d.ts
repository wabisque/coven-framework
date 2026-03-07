export default class ErrorHandler {
    /**
     * @param {*} error
     * @returns {Response}
     */
    render(error: any): Response;
    /**
     * @param {*} error
     * @returns {Response}
     */
    handle(error: any): Response;
}
import type Response from '#core/Response.js';
//# sourceMappingURL=ErrorHandler.d.ts.map