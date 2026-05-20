import { FiniteAutomaton } from '@ighx/util';
import type { ManaCodeSegment, ManaDirectiveOptions, ManaPieceContext, ManaPhraseToken, ManaTemplate } from '#!';
import { ManaPieceDirective } from '#mana';

export default class ManaPhraseDirective extends ManaPieceDirective {
  constructor(tab: string, options: ManaDirectiveOptions = {}) {
    let { priority, format = `{h}{p}` } = options;

    super(tab, { priority, format });
  }

  protected override assimulate(template: ManaTemplate, automaton: FiniteAutomaton<ManaPieceContext>): ManaPhraseToken | null {
    const source = template.source.slice(automaton.context.start, automaton.context.index);
    const value = this.extract(this.format, automaton);
    const token = {
      type: 'PHRASE',
      source,
      value,
      tab: this.tab,
      priority: this.priority,
      maps: {
        overall: {
          start: template.position(automaton.context.start),
          end: template.position(automaton.context.index - 1),
        },
      },
    } as ManaPhraseToken;

    if (automaton.context.params) {
      const offset = automaton.context.start + this.tab.length + source.slice(this.tab.length).indexOf(automaton.context.params);

      token.maps.params = {
        start: template.position(offset),
        end: template.position(offset + automaton.context.params.length - 1),
      };
    }

    return token;
  }

  private extract(format: string, automaton: FiniteAutomaton<ManaPieceContext>): ManaCodeSegment[] {
    const segments = [] as ManaCodeSegment[];
    const splits = format.replace(/(^\{)|(\}$)/g, '').split('}{');

    for (const split of splits) {
      const placeholder = split[0];

      if (placeholder == 'p' && !automaton.context.params)
        continue;

      switch (placeholder) {
        case 'h':
          segments.push([placeholder, split.split(':')[1] ?? this.tab.slice(1)]);
          break;
        case 'p':
          segments.push([placeholder, automaton.context.params]);
          break;
      }
    }

    return segments;
  }
}
