import { FiniteAutomaton, type FiniteAutomatonTransition } from '@ighx/util';
import type { EnvironmentContext, EnvironmentToken } from '#!';

export default class EnviromentTokenizer {
  private static readonly BRACED_PATHS = {
    ':': 'BRACED_VARIABLE_DIRECTION',
    '-': 'BRACED_VARIABLE_FALLBACK',
    '+': 'BRACED_VARIABLE_FALLBACK',
    '}': 'BRACED_VARIABLE_END',
  } as const;
  private static readonly GENERAL_PATHS = {
    '\\': 'ESCAPE',
    $: 'VARIABLE',
    '': 'END',
  } as const;
  private static readonly TRANSITIONS = {
    LITERAL: ((context, char = '') => {
      context.type = 'LITERAL';

      if (char in this.GENERAL_PATHS)
        return this.converge(context, char);

      context.value = context.source += char;
    }) as FiniteAutomatonTransition<EnvironmentContext, string>,
    ESCAPE: ((context, char = '') => {
      context.type = 'ESCAPE';

      if (!/[$\\]/.test(char))
        return this.cancel(context, char);

      return this.converge(context, char);
    }) as FiniteAutomatonTransition<EnvironmentContext, string>,
    VARIABLE: ((context, char = '') => {
      context.type = 'VARIABLE';

      if (!/[A-Za-z_{]/.test(char))
        return this.cancel(context, char);

      const braced = char == '{';

      context.source += char;
      context.value += braced ? '' : char;

      return braced ? 'BRACED_VARIABLE' : 'VARIABLE_NAME';
    }) as FiniteAutomatonTransition<EnvironmentContext, string>,
    VARIABLE_NAME: ((context, char = '') => {
      if (!/[A-Za-z_\d]/.test(char))
        return this.converge(context, char);

      context.source += char;
      context.value += char;
    }) as FiniteAutomatonTransition<EnvironmentContext, string>,
    BRACED_VARIABLE: ((context, char = '') => {
      if (!/[A-Za-z_\s]/.test(char))
        return this.cancel(context, char);

      const valid = /[A-Za-z_]/.test(char);

      context.source += char;
      context.value += valid ? char : '';

      return valid ? 'BRACED_VARIABLE_NAME' : null;
    }) as FiniteAutomatonTransition<EnvironmentContext, string>,
    BRACED_VARIABLE_NAME: ((context, char = '') => {
      if (!/[A-Za-z_:+-}\d\s]/.test(char))
        return this.cancel(context, char);

      context.source += char;
      context.value += /[A-Za-z_\d]/.test(char) ? char : '';
      context.direction = char == '-' ? 'DEFAULT' : (char == '+' ? 'ALTERNATE' : null);
      context.force = char == ':';

      return /\s/.test(char)
        ? 'BRACED_VARIABLE_NAME_END'
        : this.BRACED_PATHS[char as keyof typeof this.BRACED_PATHS];
    }) as FiniteAutomatonTransition<EnvironmentContext, string>,
    BRACED_VARIABLE_NAME_END: ((context, char = '') => {
      if (!/[-+:}\s]/.test(char))
        return this.cancel(context, char);

      context.source += char;
      context.direction = char == '-' ? 'DEFAULT' : (char == '+' ? 'ALTERNATE' : null);
      context.force = char == ':';

      return this.BRACED_PATHS[char as keyof typeof this.BRACED_PATHS];
    }) as FiniteAutomatonTransition<EnvironmentContext, string>,
    BRACED_VARIABLE_DIRECTION: ((context, char = '') => {
      if (!/[-+\s]/.test(char))
        return this.cancel(context, char);

      context.source += char;
      context.direction = char == '-' ? 'DEFAULT' : (char == '+' ? 'ALTERNATE' : null);

      return this.BRACED_PATHS[char as keyof typeof this.BRACED_PATHS];
    }) as FiniteAutomatonTransition<EnvironmentContext, string>,
    BRACED_VARIABLE_FALLBACK: ((context, char = '') => {
      if (!/[A-Za-z_\s]/.test(char))
        return this.cancel(context, char);

      const valid = /[A-Za-z_]/.test(char);

      context.source += char;
      context.fallback = valid ? char : '';

      return valid ? 'BRACED_VARIABLE_FALLBACK_NAME' : null;
    }) as FiniteAutomatonTransition<EnvironmentContext, string>,
    BRACED_VARIABLE_FALLBACK_NAME: ((context, char = '') => {
      if (!/[A-Za-z_}\d\s]/.test(char))
        return this.cancel(context, char);

      context.source += char;
      context.fallback += /[A-Za-z_\d]/.test(char) ? char : '';

      if (/\s/.test(char))
        return 'BRACED_VARIABLE_FALLBACK_END';

      return char == '}' ? 'BRACED_VARIABLE_END' : null;
    }) as FiniteAutomatonTransition<EnvironmentContext, string>,
    BRACED_VARIABLE_FALLBACK_END: ((context, char = '') => {
      if (!/[}\s]/.test(char))
        return this.cancel(context, char);

      context.source += char;

      return char == '}' ? 'BRACED_VARIABLE_END' : null;
    }) as FiniteAutomatonTransition<EnvironmentContext, string>,
    BRACED_VARIABLE_END: ((context, char = '') => this.converge(context, char)) as FiniteAutomatonTransition<EnvironmentContext, string>,
  } as const;

  private static cancel(context: EnvironmentContext, char: string): string {
    const change = this.GENERAL_PATHS[char as keyof typeof this.GENERAL_PATHS];
    const token = context.tokens.at(-1);

    if (change) {
      if (token?.type == 'LITERAL')
        token.value = token.source += context.source;
      else if (context.source)
        context.tokens.push({ type: 'LITERAL', source: context.source, value: context.source });

      if (change != 'END')
        context.type = change;

      context.source = char;
      context.value = '';
    } else {
      context.type = 'LITERAL';
      context.value = context.source += char;

      if (token?.type == 'LITERAL') {
        context.value = context.source = token.source + context.source;
        context.tokens.pop();
      }
    }

    context.fallback = '';
    context.direction = null;
    context.force = false;

    return change ?? 'LITERAL';
  }

  private static converge(context: EnvironmentContext, char: string): string {
    if (context.source) {
      context.tokens.push({
        type: context.type,
        source: context.source,
        value: context.value,
        ...context.type == 'VARIABLE' ? {
          fallback: context.fallback || null,
          direction: context.direction || null,
          force: context.force,
        } : undefined,
      } as EnvironmentToken);
    }

    const change = this.GENERAL_PATHS[char as keyof typeof this.GENERAL_PATHS];

    context.source = char;
    context.value = change ? '' : char;
    context.fallback = '';
    context.direction = null;
    context.force = false;

    return change ?? 'LITERAL';
  }

  private readonly automaton: FiniteAutomaton<EnvironmentContext, string>;
  private readonly value: string;

  constructor(value: string) {
    this.value = value;

    this.automaton = new FiniteAutomaton(
      {
        type: 'LITERAL',
        value: '',
        source: '',
        fallback: '',
        direction: null,
        force: false,
        tokens: [],
      },
      new.target.TRANSITIONS,
      'LITERAL',
      ['END'],
    );
  }

  tokenize(): EnvironmentToken[] {
    if (!this.automaton.done && !this.automaton.run(this.value))
      throw new SyntaxError('Unexpected end of environment variable.');

    return this.automaton.context.tokens;
  }
}
