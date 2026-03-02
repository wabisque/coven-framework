/**
 * @import ManaDirective from './ManaDirective.js';
 * @import { ManaToken } from '#~/index.js';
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
    for(const name in dependencies) {
      if(!/^[A-Za-z_$][A-Za-z\d_$]*$/.test(name))
        throw new Error(`Invalid dependency name "${name}".`);

      if(name in this._dependencies)
        throw new Error(`Dependency with name "${name}" already exists.`);

      this._dependencies[name] = dependencies[name];
    }
  }

  /**
   * @param {string} source
   * @param {number} index
   * @returns {ManaToken?}
   */
  try(source, index) {
    const { directive } = this._directives.reduce((carry, directive) => {
      if(directive.matches(source, index) && directive.start.length > carry.strength) {
        carry.directive = directive, carry.strength = directive.start.length;
      }

      return carry;
    }, { directive: /** @type {ManaDirective?} */ (null), strength: 0 });

    return !!directive ? directive.tokenize(source, index) : null;
  }
}
