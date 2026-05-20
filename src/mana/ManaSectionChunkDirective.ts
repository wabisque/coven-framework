import { type FiniteAutomaton } from '@ighx/util';
import type { ManaChunkContext, ManaDirectiveOptions, ManaSectionToken } from '#!';
import { ManaChunkDirective, ManaParentDirective, ManaSyntaxError } from '#mana';
import { splitCode } from '#internal/mana.js';
import { type ManaTemplate } from '#mana';

export default class ManaSectionChunkDirective extends ManaChunkDirective {
  constructor(options: ManaDirectiveOptions = {}) {
    let { priority } = options;

    super('section', {
      priority,
      format: '{p}',
      directives: [new ManaParentDirective({ 'priority': -1 })],
      ignore: ['APPEND', 'EXTEND', 'PREPEND', 'SECTION', 'STACK', 'YIELD'],
    });
  }

  protected override assimulate(template: ManaTemplate, automaton: FiniteAutomaton<ManaChunkContext>): ManaSectionToken | null {
    const source = template.source.slice(automaton.context.start, automaton.context.index);
    const [arg] = splitCode(automaton.context.params);

    if (!arg)
      throw new ManaSyntaxError(template, automaton.context.start, this.tab.length, `${this.tab} directive requires at least one argument.`);

    const offset = automaton.context.start + this.tab.length + source.slice(this.tab.length).indexOf(arg);

    return {
      type: 'SECTION',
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
