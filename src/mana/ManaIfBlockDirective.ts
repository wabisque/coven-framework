import type { ManaDirectiveOptions } from '#~';
import { ManaBlockDirective } from '#mana';

export default class ManaIfBlockDirective extends ManaBlockDirective {
  constructor(options: ManaDirectiveOptions = {}) {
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
