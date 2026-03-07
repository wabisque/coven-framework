/**
 * @import { ManaAssembly, ManaRenderFunction, ManaParsingToken } from '#~';
 * @import ManaDirective from '#mana/ManaDirective.js';
 */

import ManaAssembler from '#mana/ManaAssembler.js';
import ManaCompiler from '#mana/ManaCompiler.js';
import ManaTokenizer from '#mana/ManaTokenizer.js';

export default class ManaEngine {
  /**
   * @readonly
   * @type {number}
   */
  maxTimeout;

  /**
   * @private
   * @readonly
   * @type {Record<string, *>}
   */
  _dependencies;
  /**
   * @private
   * @readonly
   * @type {ManaDirective[]}
   */
  _directives;

  /**
   * @param {number} maxTimeout
   */
  constructor(maxTimeout = 2000) {
    this.maxTimeout = maxTimeout;

    this._directives = [];
    this._dependencies = {};
  }

  /**
   * @param {string} template
   * @returns {ManaAssembly}
   */
  assemble(template) {
    return new ManaAssembler(this, template).assemble();
  }

  /**
   * @param {string} template
   * @param {Record<string, *>} [data]
   * @returns {ManaRenderFunction}
   */
  compile(template, data = undefined) {
    return new ManaCompiler(this, template, data).compile();
  }

  /**
   * @param {[directive: ManaDirective, ...others: ManaDirective[]]} directives
   */
  extend(...directives) {
    this._directives.push(...directives)
  }

  /**
   * @param {Record<string, *>} data
   * @returns {Record<string, *>}
   */
  inject(data) {
    for (const key in this._dependencies)
      data[key] ??= this._dependencies[key];

    return data;
  }

  /**
   * @param {Record<string, *>} dependencies
   * @returns {void}
   */
  provide(dependencies) {
    for (const name in dependencies) {
      if (!/^[A-Za-z_$][A-Za-z\d_$]*$/.test(name))
        throw new Error(`Invalid dependency name "${name}".`);

      this._dependencies[name] = dependencies[name];
    }
  }

  /**
   * @param {string} template
   * @param {Record<string, *>} [data]
   * @returns {Promise<string>}
   */
  async render(template, data = {}) {
    return await this.compile(template, data)();
  }

  /**
   * @param {string} source
   * @param {number} index
   * @returns {ManaDirective?}
   */
  test(source, index) {
    const { directive } = this._directives.reduce((carry, directive) => {
      const check = directive.test(source, index)
        && (carry.level >= 0 && (directive.level > carry.level || directive.level < 0)
          || directive.level == carry.level && directive.tab.length > carry.strength);

      if (check)
        carry.directive = directive, carry.strength = directive.tab.length, carry.level = directive.level;

      return carry;
    }, { directive: /** @type {ManaDirective?} */ (null), strength: 0, level: 0 });

    return directive;
  }

  /**
   * @param {string} template
   * @return {ManaParsingToken[]}
   */
  tokenize(template) {
    return new ManaTokenizer(this, template).tokenize();
  }

  /**
   * @param {string} source
   * @param {number} index
   * @returns {ManaParsingToken?}
   */
  try(source, index) {
    const directive = this.test(source, index);

    return directive?.engage(this, source, index) ?? null;
  }
}
