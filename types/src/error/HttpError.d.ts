export default class HttpError extends Error {
    /**
     * @param {HttpStatusCode} status
     * @param {string} [message = STATUS_CODES[code] ?? 'Whoops! Something went wrong.']
     * @param {ErrorOptions} [options]
     */
    constructor(status: HttpStatusCode, message?: string, options?: ErrorOptions);
    /**
     * @readonly
     * @type {HttpStatusCode}
     */
    readonly status: HttpStatusCode;
    /**
     * @private
     * @type {Response | undefined}
     */
    private _response;
    /**
     * @readonly
     * @type {string}
     */
    readonly get name(): string;
    /**
     * @returns {Response}
     */
    render(): Response;
}
import type { HttpStatusCode } from '#~';
import Response from '#core/Response.js';
//# sourceMappingURL=HttpError.d.ts.map