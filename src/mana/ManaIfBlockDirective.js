/**
 * @import { ManaDirectiveOptions } from '#~';
 */

import { ManaBlockDirective } from '#mana';

export default class ManaIfBlockDirective extends ManaBlockDirective {
  /**
   * @param {Pick<ManaDirectiveOptions, 'priority'>} [options = {}] 
   */
  constructor(options = {}) {
    let { priority } = options;

    super('if', {
      priority,
      directives: [
        new ManaBlockDirective('elseif', { format: '{h:else if}{p}' }),
        new ManaBlockDirective('else', { format: '{h}' }),
      ],
    });
  }
}
