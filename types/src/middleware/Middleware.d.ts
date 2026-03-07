/**
 * @import { PipelineAdvance } from '#~';
 * @import Request from '#core/Request.js';
 * @import Response from '#core/Response.js';
 */
/**
 * @abstract
 */
export default class Middleware {
    /**
     * @param {Request} request
     * @param {PipelineAdvance<Response>} next
     * @returns {Promise<Response>}
     */
    handle(request: Request, next: PipelineAdvance<Response>): Promise<Response>;
}
import type Request from '#core/Request.js';
import type Response from '#core/Response.js';
import type { PipelineAdvance } from '#~';
//# sourceMappingURL=Middleware.d.ts.map