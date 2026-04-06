/**
 * @import { ManaDirectiveOptions, ManaPlainToken, ManaTokenizerOptions } from '#~';
 * @import { ManaTemplate } from '#mana';
 */

import { ManaDirective } from '#mana';

export default class ManaEscapeDirective extends ManaDirective {
  /**
   * @param {Pick<ManaDirectiveOptions, 'priority'>} [options = {}]
   */
  constructor(options = {}) {
    let { priority } = options;

    super('@', { priority });
  }

  /**
   * @override
   * @param {ManaTemplate} template
   * @param {number} start
   * @param {ManaTokenizerOptions} [options = {}]
   * @returns {ManaPlainToken?}
   */
  engage(template, start, options = {}) {
    let { fallback } = options

    if (!this.test(template, start))
      return null;

    const target = template.sample(start + this.tab.length)?.source
      ?? template.source.slice(start + this.tab.length).match(fallback ?? '')?.[0];

    if (!target)
      return null;

    return {
      type: 'ESCAPE',
      source: this.tab + target,
      value: target,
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
