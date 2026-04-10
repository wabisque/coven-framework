/**
 * @import { PipelineAdvance } from '#~';
 * @import { Request } from '#request';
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
import type { Request } from '#request';
import type { Response } from '#response';
import type { PipelineAdvance } from '#~';
//# sourceMappingURL=Middleware.d.ts.map