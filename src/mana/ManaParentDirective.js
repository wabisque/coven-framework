/**
 * @import { ManaDirectiveOptions, ManaParentToken, ManaPieceContext } from '#~';
 * @import { ManaTemplate } from '#mana';
 * @import { FiniteAutomaton } from '#util';
 */

import { ManaPieceDirective } from '#mana';

export default class ManaParentDirective extends ManaPieceDirective {
  /**
   * @param {Pick<ManaDirectiveOptions, 'priority'>} [options = {}]
   */
  constructor(options = {}) {
    let { priority } = options;

    super('parent', { priority });
  }

  /**
   * @override
   * @param {ManaTemplate} template
   * @param {FiniteAutomaton<ManaPieceContext>} automaton
   * @returns {ManaParentToken?}
   */
  _assimulate(template, automaton) {
    return {
      type: 'PARENT',
      source: template.source.slice(automaton.context.start, automaton.context.index),
      value: '',
      tab: this.tab,
      priority: this.priority,
      maps: {
        overall: {
          start: template.position(automaton.context.start),
          end: template.position(automaton.context.index - 1),
        },
      },
    };
  }
}
