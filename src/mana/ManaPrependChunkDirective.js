/**
 * @import { ManaChunkContext, ManaDirectiveOptions, ManaPrependToken } from '#~';
 * @import { ManaTemplate } from '#mana';
 * @import { FiniteAutomaton } from '#util';
 */

import { ManaChunkDirective, ManaSyntaxError } from '#mana';
import { splitCode } from '#internal/mana.js';

export default class ManaPrependChunkDirective extends ManaChunkDirective {
  /**
   * @param {Pick<ManaDirectiveOptions, 'priority'>} [options = {}]
   */
  constructor(options = {}) {
    let { priority } = options;

    super('prepend', {
      priority,
      format: '{p}',
      embedded: true,
      ignore: ['APPEND', 'EXTEND', 'PREPEND', 'SECTION', 'STACK', 'YIELD'],
    });
  }

  /**
   * @override
   * @param {ManaTemplate} template
   * @param {FiniteAutomaton<ManaChunkContext>} automaton
   * @returns {ManaPrependToken?}
   */
  _assimulate(template, automaton) {
    const source = template.source.slice(automaton.context.start, automaton.context.index);
    const [arg] = splitCode(automaton.context.params);

    if (!arg)
      throw new ManaSyntaxError(template, automaton.context.start, this.tab.length, `${this.tab} directive requires at least one argument.`);

    const offset = automaton.context.start + this.tab.length + source.slice(this.tab.length).indexOf(arg);

    return {
      type: 'PREPEND',
      source,
      value: {
        params: [arg],
        body: automaton.context.tokens,
      },
      tab: this.tab,
      priority: this.priority,
      maps: {
        overall: {
          start: template.position(automaton.context.start),
          end: template.position(automaton.context.index - 1),
        },
        params: [
          {
            start: template.position(offset),
            end: template.position(offset + arg.length - 1),
          },
        ],
      },
    };
  }
}
