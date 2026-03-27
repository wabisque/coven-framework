/**
 * @import { ManaToken } from '#~';
 * @import { ManaBlockDirective, ManaTemplate } from '#mana';
 */

/**
 * @abstract
 */
export default class ManaDirective {
  /**
   * @protected
   * @readonly
   * @constant
   */
  static _BRACE_ENDS = {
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
   * @abstract
   * @param {string} tab
   * @param {string} [cap = '']
   * @param {number} [priority = 0]
   */
  constructor(tab, cap = '', priority = 0) {
    if (new.target == ManaDirective)
      throw new TypeError('Cannot instantiate abstract class ManaDirective.');

    if (!tab)
      throw new TypeError('Directive tab cannot be empty.');

    if (priority < -1)
      throw new RangeError(`Invalid priority ${priority}. Priority must be -1 or greater.`);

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
    throw new TypeError(`${this.constructor.name} must implement the engage() method.`);
  }

  /**
   * @abstract
   * @param {ManaTemplate} template
   * @param {number} start
   * @returns {boolean}
   */
  test(template, start) {
    throw new TypeError(`${this.constructor.name} must implement the test() method.`);
  }
}
