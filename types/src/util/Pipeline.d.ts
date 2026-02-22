/**
 * @import { PipelineAdvance, PipelinePipe, PipelinePump } from '#~/index.js';
 */
/**
 * @template {*} [TInput = *]
 * @template {*} [TOutput = *]
 */
export default class Pipeline<TInput extends unknown = any, TOutput extends unknown = any> {
    /**
     *
     * @param {TInput} input
     * @param {PipelinePump<TInput, TOutput>} pump
     * @param {PipelinePipe<TInput, TOutput>[]} pipes
     */
    constructor(input: TInput, pump: PipelinePump<TInput, TOutput>, pipes?: PipelinePipe<TInput, TOutput>[]);
    /**
     * @private
     * @type {boolean}
     */
    private _done;
    /**
     * @private
     * @readonly
     * @type {TInput}
     */
    private readonly _input;
    /**
     * @private
     * @type {TOutput | undefined}
     */
    private _output;
    /**
     * @private
     * @readonly
     * @type {PipelinePipe<TInput, TOutput>[]}
     */
    private readonly _pipes;
    /**
     * @private
     * @readonly
     * @type {PipelinePump}
     */
    private readonly _pump;
    /**
     * @returns {Promise<TOutput>}
     */
    run(): Promise<TOutput>;
    /**
     * @private
     * @param {number} [index = 0]
     * @returns {Promise<TOutput>}
     */
    private _advance;
    _returnable: any;
}
import type { PipelinePump } from '#~/index.js';
import type { PipelinePipe } from '#~/index.js';
//# sourceMappingURL=Pipeline.d.ts.map