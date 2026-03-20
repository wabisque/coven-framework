/**
 * @import { ManaToken } from '#~';
 * @import { ManaBlockDirective, ManaTemplate } from '#mana';
 */

/**
 * @abstract
 */
export default class ManaDirective {
  /**
   * @readonly
   * @constant
   */
  static BRACE_ENDS = {
    ')': '(',
    ']': '[',
    '}': '{',
  };

  /**
   * @readonly
   * @type {string}
   */
  cap;
  /**
   * @readonly
   * @type {number}
   */
  priority;
  /**
   * @readonly
   * @type {string}
   */
  tab;

  /**
   * @param {string} tab
   * @param {string} [cap = '']
   * @param {number} [priority = 0]
   */
  constructor(tab, cap = '', priority = 0) {
    if (new.target == ManaDirective)
      throw new Error('Cannot instantiate abstract class ManaDirective.');

    if (!tab)
      throw new Error('Tab cannot be an empty string.');

    if (priority < -1)
      throw new Error('Priority cannot be less than -1.');

    this.tab = tab;
    this.cap = cap;
    this.priority = priority | 0;
  }

  /**
   * @abstract
   * @param {ManaTemplate} template
   * @param {number} start
   * @param {RegExp?} [breakpoint = null]
   * @param {ManaBlockDirective[]} [scope]
   * @returns {ManaToken?}
   */
  engage(template, start, breakpoint = null, scope = undefined) {
    throw new Error('Abstract method `engage` must be implemented.');
  }

  /**
   * @abstract
   * @param {ManaTemplate} template
   * @param {number} start
   * @returns {boolean}
   */
  test(template, start) {
    throw new Error('Abstract method `test` must be implemented.');
  }
}
