import type { ManaDirectiveOptions } from '#~';
import { ManaExpressionDirective } from '#mana';

export default class ManaUnsafeExpressionDirective extends ManaExpressionDirective {
  constructor(options: ManaDirectiveOptions = {}) {
    let { priority } = options;

    super('{!!', '!!}', { priority });
  }
}
