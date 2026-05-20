import { FiniteAutomaton, type FiniteAutomatonTransition } from '@ighx/util';
import type { ManaChunkContext, ManaDirectiveOptions, ManaTokenizerOptions, ManaToken, ManaBlockToken } from '#!';
import { ManaDirective, ManaSyntaxError, type ManaTemplate } from '#mana';

export default abstract class ManaChunkDirective extends ManaDirective {
  private static readonly TRANSITIONS = {
    TAB: ((context, char = '') => {
      if (!context.labelled && !context.parameterized || char == ':' && !context.labelled || char == '(' && !context.parameterized)
        return context.raw ? 'BODY' : 'TOKENS';

      context.index++;

      if (/\s/.test(char))
        return 'TAB_END';

      switch (char) {
        case ':':
          return 'LABEL_START';
        case '(':
          context.params = context.braces = char;

          return 'PARAMETER';
        default:
          return context.raw ? 'BODY' : 'TOKENS';
      }
    }) as FiniteAutomatonTransition<ManaChunkContext, string>,
    TAB_END: ((context, char = '') => {
      if (char == ':' && !context.labelled || char == '(' && !context.parameterized) {
        context.index = context.start + context.tab.length;

        return context.raw ? 'BODY' : 'TOKENS';
      }

      context.index++;

      if (/\s/.test(char))
        return;

      switch (char) {
        case ':':
          return 'LABEL_START';
        case '(':
          context.params = context.braces = char;

          return 'PARAMETER';
        default:
          return context.raw ? 'BODY' : 'TOKENS';
      }
    }) as FiniteAutomatonTransition<ManaChunkContext, string>,
    LABEL_START: ((context, char = '') => {
      if (!/[A-Za-z_$]/.test(char))
        throw new ManaSyntaxError(context.template, context.index, 1, `Unexpected "${char}" while parsing ${context.tab}. Expected an alphabetic or ($) character.`);

      context.index++;
      context.label = char;

      return 'LABEL';
    }) as FiniteAutomatonTransition<ManaChunkContext, string>,
    LABEL: ((context, char = '') => {
      if (char == '(' && !context.parameterized) {
        context.index = context.template.source.slice(0, context.index).lastIndexOf(context.label) + context.label.length;

        return context.raw ? 'BODY' : 'TOKENS';
      }

      if (/[A-Za-z_$\d]/.test(char)) {
        context.index++;
        context.label += char;

        return;
      }

      context.index++;

      if (/\s/.test(char))
        return 'LABEL_END';

      switch (char) {
        case '(':
          context.params = context.braces = char;

          return 'PARAMETER';
        default:
          return context.raw ? 'BODY' : 'TOKENS';
      }
    }) as FiniteAutomatonTransition<ManaChunkContext, string>,
    LABEL_END: ((context, char = '') => {
      if (char == '(' && !context.parameterized) {
        context.index = context.template.source.slice(0, context.index).lastIndexOf(context.label) + context.label.length;

        return context.raw ? 'BODY' : 'TOKENS';
      }

      context.index++;

      if (/\s/.test(char))
        return;

      switch (char) {
        case '(':
          context.params = context.braces = char;

          return 'PARAMETER';
        default:
          return context.raw ? 'BODY' : 'TOKENS';
      }
    }) as FiniteAutomatonTransition<ManaChunkContext, string>,
    PARAMETER: ((context, char = '') => {
      const brace = context.braces.at(-1) ?? '';
      const general = /[([{]/.test(brace);

      context.index++;
      context.params += char;

      if (general) {
        if (/[([{'"`]/.test(char))
          context.braces += char;
        else if (this.BRACE_ENDS[char as keyof typeof this.BRACE_ENDS] == brace)
          context.braces = context.braces.slice(0, -1);

        if (!context.braces)
          return context.raw ? 'BODY' : 'TOKENS';

        return;
      }

      switch (char) {
        case '\'':
        case '"':
        case '`':
          context.braces = char == brace ? context.braces.slice(0, -1) : context.braces;

          return;
        case '\\':
          return 'PARAMETER_ESCAPE';
        case '$':
          return brace == '`' ? 'PARAMETER_INTERPOLATION' : null;
        default:
          return;
      }
    }) as FiniteAutomatonTransition<ManaChunkContext, string>,
    PARAMETER_ESCAPE: ((context, char = '') => {
      context.index++;
      context.params += char;

      return 'PARAMETER';
    }) as FiniteAutomatonTransition<ManaChunkContext, string>,
    PARAMETER_INTERPOLATION: ((context, char = '') => {
      context.index++;
      context.params += char;
      context.braces += char == '{' ? char : '';

      return char == '\\' ? 'PARAMETER_ESCAPE' : 'PARAMETER';
    }) as FiniteAutomatonTransition<ManaChunkContext, string>,
    BODY: ((context, char = '') => {
      if (!context.braces && char == context.cap[0]) {
        context.index++;
        context.end = char;

        return 'CAP';
      }

      const brace = context.braces.at(-1) ?? '';
      const general = /[([{]/.test(brace);

      context.index++;
      context.body += char;

      if (general) {
        if (/[([{'"`]/.test(char))
          context.braces += char;
        else if (this.BRACE_ENDS[char as keyof typeof this.BRACE_ENDS] == brace)
          context.braces = context.braces.slice(0, -1);

        return;
      }

      switch (char) {
        case '\'':
        case '"':
        case '`':
          context.braces = char == brace ? context.braces.slice(0, -1) : context.braces;

          return;
        case '\\':
          return 'ESCAPE';
        case '$':
          return brace == '`' ? 'INTERPOLATION' : null;
        default:
          return;
      }
    }) as FiniteAutomatonTransition<ManaChunkContext, string>,
    ESCAPE: ((context, char = '') => {
      context.index++;
      context.body += char;

      return 'BODY';
    }) as FiniteAutomatonTransition<ManaChunkContext, string>,
    INTERPOLATION: ((context, char = '') => {
      context.index++;
      context.body += char;
      context.braces += char == '{' ? char : '';

      return char == '\\' ? 'ESCAPE' : 'BODY';
    }) as FiniteAutomatonTransition<ManaChunkContext, string>,
    TOKENS: ((context) => {
      const scoped = !context.template.uses(context.origin);
      const tokens = context.template.tokenize(context.index, {
        scope: [context.directives, ...context.scope],
        breakpoint: context.breakpoint,
        bail: scoped,
      });

      for (const token of tokens) {
        context.index += token.source.length;

        if (context.mode == 'chain' && token.type == 'BLOCK' && token.scoped)
          context.tether.push(token);
        else if (/^chain|wrap$/.test(context.mode) || token.type == 'BLOCK' && token.scoped)
          context.tokens.push(token);
      }

      context.index += scoped ? 0 : context.cap.length;

      if (scoped || context.template.source.slice(context.start, context.index).endsWith(context.cap)) {
        const firstRegexp = /^[^\S\n\r]*(\n|\r|\r\n)?/g;
        const lastRegexp = /(\n|\r|\r\n)?[^\S\n\r]*$/g;
        let first;
        let last;

        if (context.mode == 'embed') {
          first = (context.tokens[0] as ManaBlockToken).value.body[0];

          if (first?.type == 'LITERAL')
            first.value = first.value.replace(firstRegexp, '');
        } else {
          first = context.tokens[0];
          last = context.tokens.at(-1);

          if (first?.type == 'LITERAL')
            first.value = first.value.replace(firstRegexp, scoped ? '$1' : '');

          if (last?.type == 'LITERAL')
            last.value = last.value.replace(lastRegexp, '');

          for (const tether of context.tether) {
            first = tether.value.body[0];

            if (first?.type == 'LITERAL')
              first.value = first.value.replace(firstRegexp, '');
          }
        }

        return 'END';
      }
    }) as FiniteAutomatonTransition<ManaChunkContext, string>,
    CAP: ((context, char = '') => {
      context.index++;
      context.end += context.end.length < context.cap.length ? char : '';

      if (!context.cap.startsWith(context.end)) {
        context.body += context.end;
        context.end = '';

        return 'BODY';
      }

      return context.end.length == context.cap.length ? 'END' : null;
    }) as FiniteAutomatonTransition<ManaChunkContext, string>,
  } as const;

  protected readonly format: string;

  private readonly capRegexp: RegExp;
  private readonly directives: ManaDirective[];
  private readonly mode: 'chain' | 'embed' | 'wrap';
  private readonly ignore: ManaToken['type'][];
  private readonly labelled: boolean;
  private readonly parameterized: boolean;
  private readonly raw: boolean;
  private readonly tabRegexp: RegExp;

  constructor(tab: string, options: ManaDirectiveOptions = {}) {
    if (new.target == ManaDirective)
      throw new TypeError('Cannot instantiate abstract class ManaDirective.');

    let { priority, format = '', raw = false, mode = 'wrap', directives = [], ignore = [] } = options;

    if (!tab)
      throw new TypeError(`Invalid tab "${tab}". Tab cannot be empty.`);

    if (!/^[A-Za-z_][A-Za-z_\d]*$/.test(tab))
      throw new TypeError(`Invalid tab "${tab}". Tab must be a valid JavaScript identifier.`);

    super(`@${tab}`, { cap: `@end${tab}`, priority });

    this.validate(format);

    this.format = format;
    this.raw = raw;
    this.mode = mode;
    this.directives = directives;
    this.ignore = [...new Set(ignore)];

    this.labelled = /l/.test(this.format);
    this.parameterized = /p/.test(this.format);

    // @ts-ignore
    this.tabRegexp = new RegExp(`^${RegExp.escape(this.tab)}(?![A-Za-z_\d])`);
    // @ts-ignore
    this.capRegexp = new RegExp(`^${RegExp.escape(this.cap)}`);
  }

  override engage(template: ManaTemplate, start: number, options: ManaTokenizerOptions = {}): ReturnType<typeof this.assimulate> {
    let { scope = [], ignore = [], breakpoint = null } = options;

    if (!this.test(template, start))
      return null;

    const automaton = new FiniteAutomaton(
      {
        origin: this,
        template,
        tab: this.tab,
        cap: this.cap,
        mode: this.mode,
        breakpoint: breakpoint ?? this.capRegexp,
        start,
        index: start + this.tab.length,
        braces: '',
        label: '',
        params: '',
        body: '',
        end: '',
        tokens: [],
        tether: [],
        directives: this.directives,
        ignore: [...new Set(this.ignore.concat(ignore))],
        parameterized: this.parameterized,
        labelled: this.labelled,
        raw: this.raw,
        scope,
      },
      (this.constructor as typeof ManaChunkDirective).TRANSITIONS,
      'TAB',
      ['END'],
    );

    while (!automaton.next(template.source[automaton.context.index]) && automaton.context.index < template.source.length);

    if (!automaton.done)
      throw new ManaSyntaxError(template, automaton.context.start, this.tab.length, `Unexpected end of file while parsing ${this.tab}.`);

    automaton.context.params = automaton.context.params.replace(/(^\(\s*)|(\s*\)$)/g, '');
    automaton.context.body = automaton.context.body.trim();

    return this.assimulate(template, automaton);
  }

  override test(template: ManaTemplate, start: number): boolean {
    return this.tabRegexp.test(template.source.slice(start));
  }

  protected abstract assimulate(template: ManaTemplate, automaton: FiniteAutomaton<ManaChunkContext>): ManaToken | null;

  private validate(format: string): void {
    const segments = format.split('|').filter(Boolean);

    const regexp = /^(\{(c|h(:[A-Za-z_][A-Za-z_\d]*([^\S\n\r]+[A-Za-z_][A-Za-z_\d]*)*)?|l|p\^?|t:[A-Za-z_][A-Za-z_\d]*([^\S\n\r]+[A-Za-z_][A-Za-z_\d]*)*)\})+$/;
    const colonRegexp = /^c/;
    const check = segments.length >= 0
      && segments.length <= 2
      && segments.every(segment => !segment || regexp.test(segment))
      && format
        .replace(/(^[{|])|([}|]$)/g, '')
        .split(/\}\|?\{/)
        .every((split, index, array) => !array
          .some((other, otherIndex) => otherIndex != index && other[0] == split[0] && !colonRegexp.test(other)));

    if (!check)
      throw new TypeError(`Invalid format "${format}".`);
  }
}
