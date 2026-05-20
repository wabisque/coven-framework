import type { ManaDirectiveOptions } from '#!';
import { ManaBlockDirective } from '#mana';

export default class ManaForBlockDirective extends ManaBlockDirective {
  constructor(options: ManaDirectiveOptions = {}) {
    let { priority } = options;

    super('for', { priority, format: '{l}{h}{p}', ignore: ['APPEND', 'EXTEND', 'PREPEND', 'SECTION', 'STACK', 'YIELD'] });
  }
}
