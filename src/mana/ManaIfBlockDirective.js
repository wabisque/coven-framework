/**
 * @import { ManaDirectiveOptions } from '#~';
 */

import { ManaBlockDirective } from '#mana';

export default class ManaIfBlockDirective extends ManaBlockDirective {
  /**
   * @param {ManaDirectiveOptions} [options = {}] 
   */
  constructor(options = {}) {
    let { priority } = options;

    super('if', {
      priority,
      mode: 'chain',
      directives: [
        new ManaBlockDirective('elseif', { priority: -1, format: '{h:else if}{p}' }),
        new ManaBlockDirective('else', { priority: -1, format: '{h}' }),
      ],
    });
  }
}
