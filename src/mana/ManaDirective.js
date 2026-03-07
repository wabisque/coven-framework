/**
 * @import { ManaParsingToken } from '#~';
 * @import ManaEngine from '#mana/ManaEngine.js';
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
   * @param {string} tab
   * @param {string} [cap = '']
   * @param {number} [level = 0]
   */
  constructor(tab, cap = '', level = 0) {
    if (new.target == ManaDirective)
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
   * @param {ManaEngine} engine 
   * @param {string} source 
   * @param {number} index
   * @returns {ManaParsingToken?}
   */
  engage(engine, source, index) {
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
