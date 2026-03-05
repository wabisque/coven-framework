/**
 * @import ManaCompiler from './ManaCompiler.js';
 * @import { ManaParsingToken } from '#~/index.js';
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
   * @returns {ManaParsingToken?}
   */
  engage(compiler, source, index) {
    if (!this.test(source, index))
      return null;

    const token = compiler.manager.try(compiler, source, index + 1);

    if (!token)
      return null;

    return {
      type: 'ESCAPE',
      source: this.tab + token.source,
      value: token.source,
    };
  }
}

new ManaEscapeDirective
