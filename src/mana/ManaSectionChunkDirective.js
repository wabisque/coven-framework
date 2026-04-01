/**
 * @import { ManaChunkContext, ManaDirectiveOptions, ManaSectionToken } from '#~';
 * @import { ManaTemplate } from '#mana';
 * @import { FiniteAutomaton } from '#util';
 */

import { ManaChunkDirective, ManaParentDirective } from '#mana';
import { splitCode } from '#internal/mana.js';

export default class ManaSectionChunkDirective extends ManaChunkDirective {
  /**
   * @param {Pick<ManaDirectiveOptions, 'priority'>} [options = {}]
   */
  constructor(options = {}) {
    let { priority } = options;

    super('section', {
      priority,
      format: '{p}',
      embedded: true,
      directives: [new ManaParentDirective({ 'priority': -1 })],
      ignore: ['EXTEND', 'SECTION', /* 'YIELD' */]
    });
  }

  /**
   * @override
   * @param {ManaTemplate} template
   * @param {FiniteAutomaton<ManaChunkContext>} automaton
   * @returns {ManaSectionToken?}
   */
  _assimulate(template, automaton) {
    const source = template.source.slice(automaton.context.start, automaton.context.index);
    const offset = source.indexOf('(');
    const index = offset + source.slice(offset).indexOf(automaton.context.params);

    return {
      type: 'SECTION',
      source,
      value: {
        params: automaton.context.params,
        body: automaton.context.tokens,
      },
      args: splitCode(automaton.context.params.replace(/(^\()|(\)$)/g, '').trim()),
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
