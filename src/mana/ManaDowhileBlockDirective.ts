import type { ManaDirectiveOptions } from '#~';
import { ManaBlockDirective } from '#mana';

export default class ManaDowhileBlockDirective extends ManaBlockDirective {
  constructor(options: ManaDirectiveOptions = {}) {
    let { priority } = options;

    super('dowhile', { priority, format: '{l}{h:do}|{t:while}{p}', ignore: ['APPEND', 'EXTEND', 'PREPEND', 'SECTION', 'STACK', 'YIELD'] });
  }
}
