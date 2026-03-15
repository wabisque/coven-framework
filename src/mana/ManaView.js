/**
 * @import { ManaAssembly, ManaEngine, ManaRenderFunction, ManaToken } from '#~';
 */

export default class ManaView {
  /**
   * @readonly
   * @type {Readonly<ManaAssembly>}
   */
  assembly;
  /**
   * @readonly
   * @type {Readonly<Record<string, *>>}
   */
  data;
  /**
   * @readonly
   * @type {ManaRenderFunction}
   */
  function;
  /**
   * @readonly
   * @type {string?}
   */
  path;
  /**
   * @readonly
   * @type {string}
   */
  template;
  /**
   * @readonly
   * @type {readonly ManaToken[]}
   */
  tokens;

  /**
   * @private
   * @readonly
   * @type {ManaEngine}
   */
  _engine;
  /**
   * @private
   * @type {string | undefined}
   */
  _html;

  /**
   * @readonly
   * @type {string}
   */
  get html() {
    if (this._html == null) throw new Error('View not initialized.');

    return this._html;
  }

  /**
   * @overload
   * @param {ManaEngine} engine
   * @param {string} path
   * @param {Record<string, *>} data
   * @returns {ManaView}
   *
   * @overload
   * @param {ManaEngine} engine
   * @param {string} template
   * @param {Record<string, *>} data
   * @param {true} raw
   * @returns {ManaView}
   *
   * @param {ManaEngine} engine
   * @param {string} source
   * @param {Record<string, *>} data
   * @param {boolean} [raw = false]
   */
  constructor(engine, source, data, raw = false) {
    this._engine = engine;
    this.path = raw ? null : source;
    this.template = raw ? source : engine.load(source);
    this.data = data;

    const tokens = this._engine.tokenize(this.template);
    const assembly = this._engine.assemble(tokens);
    const func = this._engine.compile(assembly, data);

    this.tokens = tokens;
    this.assembly = assembly;
    this.function = func;
  }

  /**
   * @returns {Promise<void>}
   */
  async init() {
    if (this._html != null) throw new Error('View already initialized.');

    this._html = await this.function();
  }
}
