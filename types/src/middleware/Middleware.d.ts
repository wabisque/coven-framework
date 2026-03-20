/**
 * @import { PipelineAdvance } from '#~';
 * @import { Request } from '#core';
 * @import { Response } from '#response';
 */
/**
 * @abstract
 */
export default class Middleware {
    /**
     * @abstract
     * @param {Request} request
     * @param {PipelineAdvance<Response>} next
     * @returns {Promise<Response>}
     */
    handle(request: Request, next: PipelineAdvance<Response>): Promise<Response>;
}
import type { Request } from '#core';
import type { Response } from '#response';
import type { PipelineAdvance } from '#~';
//# sourceMappingURL=Middleware.d.ts.map