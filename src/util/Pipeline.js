/**
 * @import { PipelineAdvance, PipelinePipe, PipelinePump } from '#~/index.js';
 */

/**
 * @template {*} [TInput = *]
 * @template {*} [TOutput = *]
 */
export default class Pipeline {
  /**
   * @private
   * @type {boolean}
   */
  _done;
  /**
   * @private
   * @readonly
   * @type {TInput}
   */
  _input;
  /**
   * @private
   * @type {TOutput | undefined}
   */
  _output;
  /**
   * @private
   * @readonly
   * @type {PipelinePipe<TInput, TOutput>[]}
   */
  _pipes;
  /**
   * @private
   * @readonly
   * @type {PipelinePump}
   */
  _pump;

  /**
   * 
   * @param {TInput} input
   * @param {PipelinePump<TInput, TOutput>} pump
   * @param {PipelinePipe<TInput, TOutput>[]} pipes 
   */
  constructor(input, pump, pipes = []) {
    this._input = input;
    this._pump = pump;
    this._pipes = pipes;

    this._done = false;
  }

  /**
   * @returns {Promise<TOutput>}
   */
  async run() {
    return await this._advance();
  }

  /**
   * @private
   * @param {number} [index = 0]
   * @returns {Promise<TOutput>}
   */
  async _advance(index = 0) {
    if (this._done)
      return /** @type {TOutput} */ (this._output);

    if (index >= this._pipes.length) {
      this._returnable = await this._pump(this._input);
      this._done = true;

      return this._returnable;
    }

    let pipe = this._pipes[index];
    /**
     * @type {[TInput, PipelineAdvance<TOutput>]}
     */
    const args = [this._input, () => this._advance(index + 1)];

    if (Array.isArray(pipe)) {
      const [first, ...trail] = pipe;

      pipe = first;
      args.push(...trail);
    }

    return await (typeof pipe == 'function' ? pipe(...args) : pipe.handle(...args));
  }
}
