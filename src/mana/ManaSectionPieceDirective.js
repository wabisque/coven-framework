/**
 * @import { ManaDirectiveOptions, ManaIncludeToken, ManaPieceContext, ManaSectionToken } from '#~';
 * @import { ManaTemplate } from '#mana';
 * @import { FiniteAutomaton } from '#util';
 */

import { ManaPieceDirective } from '#mana';
import { splitCode } from '#internal/mana.js';

export default class ManaSectionPieceDirective extends ManaPieceDirective {
  /**
   * @param {Pick<ManaDirectiveOptions, 'priority'>} [options = {}]
   */
  constructor(options = {}) {
    let { priority } = options;

    super('section', { priority });
  }

  /**
   * @override
   * @param {ManaTemplate} template
   * @param {FiniteAutomaton<ManaPieceContext>} automaton
   * @returns {ManaSectionToken?}
   */
  _assimulate(template, automaton) {
    const args = splitCode(automaton.context.params.replace(/(^\()|(\)$)/g, '').trim());

    if (args.length < 2)
      return null;

    const source = template.source.slice(automaton.context.start, automaton.context.index);
    const offset = source.indexOf('(');
    const index = offset + source.slice(offset).indexOf(automaton.context.params);

    return {
      type: 'SECTION',
      source,
      value: { params: automaton.context.params },
      args,
      tab: this.tab,
      priority: this.priority,
      maps: {
        overall: {
          start: template.position(automaton.context.start),
          end: template.position(automaton.context.index - 1),
        },
        params: {
          start: template.position(automaton.context.start + index),
          end: template.position(automaton.context.start + index + automaton.context.params.length - 1),
        },
      },
    };
  }
}
