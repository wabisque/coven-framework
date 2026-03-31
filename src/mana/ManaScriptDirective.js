/**
 * @import { ManaChunkContext, ManaDirectiveOptions, ManaScriptToken } from '#~';
 * @import { ManaTemplate } from '#mana';
 */

import { ManaChunkDirective } from '#mana';
import { FiniteAutomaton } from '#util';

export default class ManaScriptDirective extends ManaChunkDirective {
  /**
   * @param {Pick<ManaDirectiveOptions, 'priority'>} [options = {}]
   */
  constructor(options = {}) {
    let { priority } = options;

    super('script', { priority, raw: true });
  }

  /**
   * @override
   * @param {ManaTemplate} template
   * @param {FiniteAutomaton<ManaChunkContext>} automaton
   * @returns {ManaScriptToken?}
   */
  _assimulate(template, automaton) {
    const source = template.source.slice(automaton.context.start, automaton.context.index);

    return {
      type: 'SCRIPT',
      source,
      value: automaton.context.body || null,
      tab: this.tab,
      cap: this.cap,
      priority: this.priority,
      maps: {
        overall: {
          start: template.position(automaton.context.start),
          end: template.position(automaton.context.index - 1),
        },
        body: {
          start: template.position(automaton.context.start + source.indexOf(automaton.context.body)),
          end: template.position(automaton.context.start + source.indexOf(automaton.context.body) + automaton.context.body.length - 1),
        }
      },
    };
  }
}
