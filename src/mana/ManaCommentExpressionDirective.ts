import type { ManaDirectiveOptions } from '#~';
import { ManaExpressionDirective } from '#mana';

export default class ManaCommentExpressionDirective extends ManaExpressionDirective {
  constructor(options: ManaDirectiveOptions = {}) {
    let { priority } = options;

    super('{{--', '--}}', { priority, mute: true });
  }
}
