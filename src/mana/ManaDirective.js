/**
 * @import ManaCompiler from './ManaCompiler.js';
 * @import { ManaParsingToken } from '#~/index.js';
 */

/**
 * @abstract
 */
export default class ManaDirective {
  /**
   * @readonly
   * @type {string}
   */
  cap;
  /**
   * @readonly
   * @type {number}
   */
  level;
  /**
   * @readonly
   * @type {string}
   */
  tab;

  /**
   * 
   * @param {string} tab
   * @param {string} [cap = '']
   * @param {number} [level = 0]
   */
  constructor(tab, cap = '', level = 0) {
    if (this.constructor === ManaDirective)
      throw new Error('Cannot instantiate abstract class ManaDirective.');

    if (!tab)
      throw new Error('Tab cannot be an empty string.');

    if (level < -1)
      throw new Error('Level cannot be less than -1.');

    this.tab = tab;
    this.cap = cap;
    this.level = level | 0;
  }

  /**
   * @abstract
   * @param {ManaCompiler} compiler 
   * @param {string} source 
   * @param {number} index
   * @returns {ManaParsingToken?}
   */
  engage(compiler, source, index) {
    throw new Error('Abstract method `engage` must be implemented.');
  }

  /**
   * @param {string} source
   * @param {number} index
   * @returns {boolean}
   */
  test(source, index) {
    return this.tab == source.slice(index, index + this.tab.length);
  }
}
