/**
 * @import { ManaEscapeDirectiveOptions, ManaPlainToken } from '#~';
 * @import { ManaTemplate } from '#mana';
 */

import { ManaDirective } from '#mana';

export default class ManaEscapeDirective extends ManaDirective {
  /**
   * @param {ManaEscapeDirectiveOptions} [options = {}]
   */
  constructor(options = {}) {
    let { tab = '', priority } = options;

    super(`@${tab}`, { priority });
  }

  /**
   * @override
   * @param {ManaTemplate} template
   * @param {number} start
   * @returns {ManaPlainToken?}
   */
  engage(template, start) {
    if (!this.test(template, start))
      return null;

    const token = template.sample(start + this.tab.length);

    if (!token)
      return null;

    return {
      type: 'ESCAPE',
      source: this.tab + token.source,
      value: token.source,
      tab: this.tab,
      priority: this.priority,
    };
  }

  /**
   * @override
   * @param {ManaTemplate} template
   * @param {number} start
   * @returns {boolean}
   */
  test(template, start) {
    return this.tab == template.source.slice(start, start + this.tab.length);
  }
}
