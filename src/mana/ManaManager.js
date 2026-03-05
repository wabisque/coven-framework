/**
 * @import ManaDirective from './ManaDirective.js';
 * @import ManaCompiler from './ManaCompiler.js';
 * @import { ManaParsingToken } from '#~/index.js';
 */

export default class ManaManager {
  /**
   * @readonly
   * @type {number}
   */
  timeout;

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
   * @readonly
   * @type {Record<string, *>}
   */
  get dependencies() {
    return { ...this._dependencies };
  }

  constructor() {
    this.timeout = 1500;
    this._dependencies = {};
    this._directives = [];
  }

  /**
   * @param {[directive: ManaDirective, ...others: ManaDirective[]]} directives
   */
  extend(...directives) {
    this._directives.push(...directives)
  }

  /**
   * @param {Record<string, *> & { [K: string]: *}} dependencies
   * @returns {void}
   */
  provide(dependencies) {
    for (const name in dependencies) {
      if (!/^[A-Za-z_$][A-Za-z\d_$]*$/.test(name))
        throw new Error(`Invalid dependency name "${name}".`);

      if (name in this._dependencies)
        throw new Error(`Dependency with name "${name}" already exists.`);

      this._dependencies[name] = dependencies[name];
    }
  }

  /**
   * @param {string} source
   * @param {number} index
   * @returns {ManaDirective?}
   */
  test(source, index = 0) {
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
   * @param {ManaCompiler} compiler
   * @param {string} source
   * @param {number} index
   * @returns {ManaParsingToken?}
   */
  try(compiler, source, index = 0) {
    return this.test(source, index)?.engage(compiler, source, index) ?? null;
  }
}
