import { type FiniteAutomaton } from '@ighx/util';
import type { ManaDirectiveOptions, ManaParentToken, ManaPieceContext } from '#!';
import { ManaPieceDirective, type ManaTemplate } from '#mana';

export default class ManaParentDirective extends ManaPieceDirective {
  constructor(options: ManaDirectiveOptions = {}) {
    let { priority } = options;

    super('parent', { priority });
  }

  /**
   * @override
   * @param {ManaTemplate} template
   * @param {FiniteAutomaton<ManaPieceContext>} automaton
   * @returns {ManaParentToken?}
   */
  protected override assimulate(template: ManaTemplate, automaton: FiniteAutomaton<ManaPieceContext>): ManaParentToken | null {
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
