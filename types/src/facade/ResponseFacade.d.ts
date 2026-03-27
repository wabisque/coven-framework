export default class ResponseFacade {
    /**
     * @private
     * @readonly
     * @type {ManaEngine}
     */
    private static readonly get _view();
    /**
     * @param {*} data
     * @param {HttpStatusCode} [status = 200]
     * @param {OutgoingHttpHeaders} [headers = {}]
     * @returns {GenericResponse}
     */
    static generic(data: any, status?: HttpStatusCode, headers?: OutgoingHttpHeaders): GenericResponse;
    /**
     * @param {*} data
     * @param {HttpStatusCode} [status = 200]
     * @param {OutgoingHttpHeaders} [headers = {}]
     * @returns {JsonResponse}
     */
    static json(data: any, status?: HttpStatusCode, headers?: OutgoingHttpHeaders): JsonResponse;
    /**
     * @param {(string | Buffer)?} data
     * @param {HttpStatusCode} [status = 200]
     * @param {OutgoingHttpHeaders} [headers = {}]
     * @returns {Response}
     */
    static raw(data: (string | Buffer) | null, status?: HttpStatusCode, headers?: OutgoingHttpHeaders): Response;
    /**
     * @overload
     * @param {string} path
     * @param {Record<string, *>} [data = {}]
     * @param {HttpStatusCode} [status = 200]
     * @param {OutgoingHttpHeaders} [headers = {}]
     * @returns {ViewResponse}
     *
     * @overload
     * @param {string} template
     * @param {true} raw
     * @param {HttpStatusCode} [status = 200]
     * @param {OutgoingHttpHeaders} [headers = {}]
     * @returns {ViewResponse}
     *
     * @overload
     * @param {string} template
     * @param {Record<string, *> | undefined} data
     * @param {true} raw
     * @param {HttpStatusCode} [status = 200]
     * @param {OutgoingHttpHeaders} [headers = {}]
     * @returns {ViewResponse}
     *
     * @param  {*[]} args
     * @returns {ViewResponse}
     */
    static view(path: string, data?: Record<string, any> | undefined, status?: HttpStatusCode | undefined, headers?: OutgoingHttpHeaders | undefined): ViewResponse;
    /**
     * @overload
     * @param {string} path
     * @param {Record<string, *>} [data = {}]
     * @param {HttpStatusCode} [status = 200]
     * @param {OutgoingHttpHeaders} [headers = {}]
     * @returns {ViewResponse}
     *
     * @overload
     * @param {string} template
     * @param {true} raw
     * @param {HttpStatusCode} [status = 200]
     * @param {OutgoingHttpHeaders} [headers = {}]
     * @returns {ViewResponse}
     *
     * @overload
     * @param {string} template
     * @param {Record<string, *> | undefined} data
     * @param {true} raw
     * @param {HttpStatusCode} [status = 200]
     * @param {OutgoingHttpHeaders} [headers = {}]
     * @returns {ViewResponse}
     *
     * @param  {*[]} args
     * @returns {ViewResponse}
     */
    static view(template: string, raw: true, status?: HttpStatusCode | undefined, headers?: OutgoingHttpHeaders | undefined): ViewResponse;
    /**
     * @overload
     * @param {string} path
     * @param {Record<string, *>} [data = {}]
     * @param {HttpStatusCode} [status = 200]
     * @param {OutgoingHttpHeaders} [headers = {}]
     * @returns {ViewResponse}
     *
     * @overload
     * @param {string} template
     * @param {true} raw
     * @param {HttpStatusCode} [status = 200]
     * @param {OutgoingHttpHeaders} [headers = {}]
     * @returns {ViewResponse}
     *
     * @overload
     * @param {string} template
     * @param {Record<string, *> | undefined} data
     * @param {true} raw
     * @param {HttpStatusCode} [status = 200]
     * @param {OutgoingHttpHeaders} [headers = {}]
     * @returns {ViewResponse}
     *
     * @param  {*[]} args
     * @returns {ViewResponse}
     */
    static view(template: string, data: Record<string, any> | undefined, raw: true, status?: HttpStatusCode | undefined, headers?: OutgoingHttpHeaders | undefined): ViewResponse;
}
import type { HttpStatusCode } from '#~';
import type { OutgoingHttpHeaders } from 'node:http';
import { GenericResponse } from '#response';
import { JsonResponse } from '#response';
import { Response } from '#response';
import { ViewResponse } from '#response';
//# sourceMappingURL=ResponseFacade.d.ts.map