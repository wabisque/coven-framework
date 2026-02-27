/**
 * @template {Object} [TContext = *]
 * 
 * @callback Transition
 * @param {TContext} context
 * @param {*} input
 * @param {string} state
 * @returns {string | undefined}
 */

Error.stackTraceLimit = 50;

/**
 * @template {Object} [TContext = *]
 */
class FiniteAutomaton {
  /**
   * @type {TContext}
   */
  context;
  /**
   * @type {string}
   */
  current;
  /**
   * @type {string[]}
   */
  exits;
  /**
   * @type {string}
   */
  initial;
  /**
   * @type {string?}
   */
  previous;
  /**
   * @type {Record<string, Transition<TContext>>}
   */
  transitions;

  /**
   * @param {string} initialState
   * @param {TContext} initialContext
   * @param {Record<string, Transition<TContext>>} transitions
   * @param {[string, ...string[]]} exits
   */
  constructor(initialState, initialContext, transitions, exits) {
    this.initial = this.current = initialState;
    this.context = initialContext;
    this.transitions = transitions;
    this.exits = exits;

    this.previous = null;
  }

  /**
   * @param {*} input
   * @returns {TContext?}
   */
  next(input) {
    const state = this.transitions[this.current]?.(this.context, input, this.previous);

    this.previous = this.current;
    this.current = state ?? this.current;

    if (this.exits.includes(this.current))
      return this.context;

    return null;
  }
}

/**
 * @param {string} signature
 */
function parse(signature) {
  signature = '/' + signature;

  const tokenizer = new FiniteAutomaton(
    'LIT',
    { tokens: [], buffer: '', braces: '' },
    {
      LIT: (context, input) => {
        const map = {
          '/': 'SEP',
          '\\': 'ESC',
          '{': 'PARAM_START',
          '': 'END',
        };

        if (input in map) {
          if (!!context.buffer) {
            context.tokens.push({ type: 'LIT', value: context.buffer });
            context.buffer = '';
          }

          return map[input];
        }

        context.buffer += input;
      },
      SEP: (context, input) => {
        if (!/[\\\/]/.test(input)) {
          context.tokens.push({ type: 'SEP', value: '/' });

          if (!input)
            return 'END';

          return input == '{' ? 'PARAM_START' : (context.buffer += input, 'LIT');
        }
      },
      ESC: (context, input, state) => {
        if (!input)
          throw new Error('Unexpected `EOL` after `\\`');

        if (state == 'PARAM_REGEX')
          context.buffer += input;
        else if (state == 'LIT') {
          if (/[\\\/]/.test(input))
            return 'SEP';

          if (input != '{')
            context.tokens.push({ type: 'SEP', value: '/' });

          context.buffer += input;
        }

        return state;
      },
      PARAM_START: (context, input) => {
        if (!/[A-Za-z_$]/.test(input))
          throw new Error(`Invalid param char: [${input}]`);

        context.buffer += input;

        return 'PARAM_NAME';
      },
      PARAM_NAME: (context, input) => {
        const map = {
          ':': 'PARAM_REGEX_START',
          '?': 'PARAM_NULL',
          '}': 'PARAM_END',
        };

        if (input in map) {
          if (context.tokens.some(token => token.type == 'PARAM' && token.value == context.buffer))
            throw new Error(`Duplicate param: [${context.buffer}]`);

          context.tokens.push({ type: 'PARAM', value: context.buffer });
          context.buffer = '';

          return map[input];
        }

        if (!/[A-Za-z\d_$]/.test(input))
          throw new Error(`Unexpected \`${input}\``);

        context.buffer += input;
      },
      PARAM_REGEX_START: (context, input) => {
        if (input != '(')
          throw new Error(`Unexpected \`${input}\` after \`:\``);

        context.buffer += input;
        context.braces += input;

        return 'PARAM_REGEX';
      },
      PARAM_REGEX: (context, input) => {
        context.buffer += input;

        if (input == '\\')
          return 'ESC';

        if (/[\[\(\{\<]/.test(input))
          context.braces += input;

        if (/[\]\)\}\>]/.test(input)) {
          const map = {
            ']': '[',
            ')': '(',
            '}': '{',
            '>': '<',
          };

          if (map[input] != context.braces.at(-1))
            throw new Error(`Unexpected \`${input}\``);

          context.braces = context.braces.slice(0, -1);

          if (!context.braces) {
            if (/\?\<[A-Za-z_$][A-Za-z\d_$]*\>/.test(context.buffer))
              throw new Error(`Invalid param regexp: [${context.buffer}]`);

            context.tokens.at(-1).regexp = context.buffer;
            context.buffer = '';

            return 'PARAM_REGEX_END';
          }
        }
      },
      PARAM_REGEX_END: (context, input) => {
        const map = {
          '?': 'PARAM_NULL',
          '}': 'PARAM_END',
        };

        if (input in map)
          return map[input];

        throw new Error(`Unexpected \`${input}\``);
      },
      PARAM_NULL: (context, input) => {
        context.tokens.at(-1).optional = true;

        if (input != '}')
          throw new Error(`Unexpected \`${input}\``);

        return 'PARAM_END';
      },
      PARAM_END: (context, input) => {
        if (input == '{')
          throw new Error('Unexpected `{` after `}`');

        const token = context.tokens.at(-1);
        const optionalToken = context.tokens.findLast(token => token.type == 'PARAM' && !!token.optional);

        if (!!optionalToken && token != optionalToken)
          throw new Error(`Required parameter [${token.value}] cannot follow optional parameter [${optionalToken.value}]`);

        return ({
          '/': 'SEP',
          '\\': 'ESC',
          '': 'END',
        })[input] ?? 'LIT';
      },
    },
    ['END'],
  );

  let tokens;
  let index = 0;

  while (!(tokens = tokenizer.next(signature[index++] ?? '')?.tokens));

  const compiled = tokens
    .reduce((acc, token, index) => {
      switch (token.type) {
        case 'SEP':
          if (index < tokens.length - 1 && tokens[index + 1].type != 'PARAM')
            acc += token.value;
          break;
        case 'PARAM': {
          const next = tokens[index + 1];
          const prev = tokens[index - 1];
          const regexp = !!token.regexp ? token.regexp.slice(1, -1) : `[^${RegExp.escape(next?.value?.[0] ?? '/')}]+`;

          acc += `(${prev.type == 'SEP' ? prev.value : ''}(?<${token.value}>${regexp}))${!!token.optional ? '?' : ''}`;
          break;
        }
        default:
          acc += RegExp.escape(token.value);
      }

      return acc;
    }, '');

  return new RegExp(`^${compiled}$`);
}

const tests = [
  '/users/{id}',
  '/users/{id?}',
  '/users/{id:([1-9]\\d*)}',
  '/users/{id:([1-9]\\d*)?}',
  '/users/{id}/posts/{postId}',
  '/users/{id}/posts/{postId?}',
  '/users/{id?}/posts/{postId}',
  '/users\\posts',
  '/users\\/posts',
  '/users\\{posts}',
  '/users/{id}/posts/{id?}',
  '/users/{userId}/posts/{postId:(?<id>\d+)?}',
  '/users/{id?}/posts/{pid}',
];

for (const test of tests) {
  try {
    console.log(`[${test}]:`, parse(test));
  } catch (error) {
    console.error(error);
  }

  console.log('='.repeat(36));
}

