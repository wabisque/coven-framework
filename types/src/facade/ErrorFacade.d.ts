/**
 * @import { ErrorTraceParser } from '#~';
 */
export default class ErrorFacade {
    /**
     * @readonly
     * @constant
     */
    static readonly ERROR_TRACE_PREPARATION_CALLBACK: (err: Error, stackTraces: NodeJS.CallSite[]) => any;
    /**
     *
     * @param {ErrorTraceParser | NodeJS.CallSite} parser
     */
    static prepareStack(parser: ErrorTraceParser | NodeJS.CallSite): void;
    /**
     * @param {number} limit
     */
    static setTraceLimit(limit: number): void;
}
import type { ErrorTraceParser } from '#~';
//# sourceMappingURL=ErrorFacade.d.ts.map