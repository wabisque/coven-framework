/**
 * @import ManaCompiler from './ManaCompiler.js';
 * @import { ManaToken } from '#~/index.js';
 */

import ManaDirective from './ManaDirective.js';

export default class ManaEscapeDirective extends ManaDirective {
  /**
   * @param {string} [tab = '']
   * @param {number} [level]
   */
  constructor(tab = '', level = undefined) {
    super(`@${tab}`, undefined, level);
  }

  /**
   * @override
   * @param {ManaCompiler} compiler 
   * @param {string} source 
   * @param {number} index
   * @returns {ManaToken?}
   */
  engage(compiler, source, index) {
    console.log('ESCAPE', source, index);
    if (!this.test(source, index))
      return null;

    const nextIndex = index + this.tab.length;
    const value = compiler.manager.test(source, nextIndex) ? (source[nextIndex] ?? '') : '';

    console.log({ value });

    return {
      type: 'ESCAPE',
      source: this.tab + value,
      value: value || this.tab,
    };
  }
}

new ManaEscapeDirective
