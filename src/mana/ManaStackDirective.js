/**
 * @import { ManaDirectiveOptions, ManaPieceContext, ManaStackToken } from '#~';
 * @import { ManaTemplate } from '#mana';
 * @import { FiniteAutomaton } from '#util';
 */

import { ManaPieceDirective, ManaSyntaxError } from '#mana';
import { splitCode } from '#internal/mana.js';

export default class ManaStackDirective extends ManaPieceDirective {
  /**
   * @param {Pick<ManaDirectiveOptions, 'priority'>} [options = {}]
   */
  constructor(options = {}) {
    let { priority } = options;

    super('stack', { priority, format: '{p}' });
  }

  /**
   * @override
   * @param {ManaTemplate} template
   * @param {FiniteAutomaton<ManaPieceContext>} automaton
   * @returns {ManaStackToken?}
   */
  _assimulate(template, automaton) {
    const source = template.source.slice(automaton.context.start, automaton.context.index);
    const value = splitCode(automaton.context.params)[0];

    if (!value)
      throw new ManaSyntaxError(template, automaton.context.start, this.tab.length, `${this.tab} directive requires at least one argument.`);

    const offset = automaton.context.start + this.tab.length + source.slice(this.tab.length).indexOf(value);

    return {
      type: 'STACK',
      source,
      value,
      tab: this.tab,
      priority: this.priority,
      maps: {
        overall: {
          start: template.position(automaton.context.start),
          end: template.position(automaton.context.index - 1),
        },
        params: {
          start: template.position(offset),
          end: template.position(offset + value.length - 1),
        },
      },
    };
  }
}
