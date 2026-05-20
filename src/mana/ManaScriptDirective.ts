import { FiniteAutomaton } from '@ighx/util';
import type { ManaChunkContext, ManaDirectiveOptions, ManaScriptToken } from '#!';
import { ManaChunkDirective, type ManaTemplate } from '#mana';

export default class ManaScriptDirective extends ManaChunkDirective {
  constructor(options: ManaDirectiveOptions = {}) {
    let { priority } = options;

    super('script', { priority, raw: true });
  }

  protected override assimulate(template: ManaTemplate, automaton: FiniteAutomaton<ManaChunkContext>): ManaScriptToken | null {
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
