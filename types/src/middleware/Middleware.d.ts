/**
 * @import { PipelineAdvance } from '#~';
 * @import { Request, Response } from '#core';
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
import type { Request } from '#core';
import type { Response } from '#core';
import type { PipelineAdvance } from '#~';
//# sourceMappingURL=Middleware.d.ts.map