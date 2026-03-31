export default class ResponseFacade {
    /**
     * @private
     * @readonly
     * @type {ManaEngine}
     */
    private static readonly get _view();
    /**
     * @param {*} data
     * @param {ResponseOptions} [options]
     * @returns {GenericResponse}
     */
    static generic(data: any, options?: ResponseOptions): GenericResponse;
    /**
     * @param {*} data
     * @param {ResponseOptions} [options]
     * @returns {JsonResponse}
     */
    static json(data: any, options?: ResponseOptions): JsonResponse;
    /**
     * @param {(string | Buffer)?} data
     * @param {ResponseOptions} [options]
     * @returns {Response}
     */
    static raw(data: (string | Buffer) | null, options?: ResponseOptions): Response;
    /**
     * @param {string} source
     * @param {Pick<ManaTemplateOptions & ResponseOptions, 'data' |
     *  'raw' | 'status' | 'headers'>} [options = {}]
     * @returns {ViewResponse}
     */
    static view(source: string, options?: Pick<ManaTemplateOptions & ResponseOptions, "data" | "raw" | "status" | "headers">): ViewResponse;
}
import type { ResponseOptions } from '#~';
import { GenericResponse } from '#response';
import { JsonResponse } from '#response';
import { Response } from '#response';
import type { ManaTemplateOptions } from '#~';
import { ViewResponse } from '#response';
//# sourceMappingURL=ResponseFacade.d.ts.map