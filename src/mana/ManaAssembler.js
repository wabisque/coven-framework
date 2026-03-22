/**
 * @import { ManaAssembly, ManaAssemblyBlock, ManaDecorator, ManaSourceMap, ManaToken } from '#~';
 * @import { ManaTemplate } from '#mana';
 */

import { generatePrefix, getPosition } from '#internal/mana.js';

export default class ManaAssembler {
  /**
   * @private
   * @readonly
   * @type {ManaAssembly}
   */
  _assembly;
  /**
   * @private
   * @type {boolean}
   */
  _done;
  /**
   * @private
   * @readonly
   * @type {ManaTemplate}
   */
  _template;
  /**
   * @private
   * @readonly
   * @type {ManaToken[]}
   */
  _tokens;

  /**
   * @param {ManaTemplate} template
   * @param {ManaToken[]} tokens
   */
  constructor(template, tokens) {
    this._template = template;
    this._tokens = tokens;

    this._assembly = {
      prefix: generatePrefix('$output_'),
      code: '',
      source: this._template.source,
      state: {},
      maps: [],
    };
    this._done = false;
  }

  /**
   * @returns {ManaAssembly}
   */
  assemble() {
    if (!this._done) {
      const namespaces = [];

      this._assembly.code += `let ${this._assembly.prefix} = '';`;

      for (let index = 0; index < this._tokens.length; index++) {
        const token = this._tokens[index];
        const block = this._covert(token, this._assembly.prefix);

        if (block) {
          this._assembly.code += `\n\n${block.code}`;

          if (block.maps) {
            const offset = this._assembly.code.length - block.code.length;

            for (const [start, end, range, precise = false] of block.maps) {
              this._assembly.maps.push({
                template: range,
                target: {
                  start: getPosition(this._assembly.code, start + offset),
                  end: getPosition(this._assembly.code, end + offset)
                },
                precise
              });
            }
          }

          for (const key in block.decorators) {
            this._assembly.state[key] = block.decorators[key];
            namespaces.push(key);
          }
        }
      }

      this._assembly.code += `\n\n${namespaces.map((namespace) => `delete ${namespace}`).join('\n')}\n\nreturn ${this._assembly.prefix};`;
      this._done = true;
    }

    return this._assembly;
  }

  /**
   * @private
   * @param {string} prefix
   * @param {ManaToken} token
   * @param {number} [indent = 0]
   * @returns {ManaAssemblyBlock?}
   */
  _covert(token, prefix, indent = 0) {
    if (!token.value)
      return null;

    const spaces = '  '.repeat(indent);
    /** @type {ManaAssemblyBlock} */
    const block = { code: '' };

    if (token.type == 'PHRASE') {
      block.code = `${spaces}${token.value.map((piece) => piece[1]).join(' ')};`;
      block.maps = [
        [spaces.length, block.code.length - 1, token.maps.overall],
      ];

      if (token.maps.params) {
        const index = token.value.findIndex(([placeholder]) => placeholder == 'p');
        const [, interpolation] = token.value[index];
        const offset = spaces.length + (index > 0 ? token.value.slice(0, index).map(piece => piece[1]).join(' ').length + 1 : 0);

        block.maps.push([offset, offset + interpolation.length - 1, token.maps.params, true]);
      }
    } else if (token.type == 'EXPRESSION') {
      if (!token.value.decorators.length)
        block.code = `${spaces}${prefix} += (${token.value.code});`;
      else {
        const namespace = generatePrefix('$decorators_');

        block.code = `${spaces}${prefix} += ${namespace}.reduce((carry, decorator) => decorator(carry), (${token.value.code}));`;
        block.decorators = { [namespace]: token.value.decorators };
        block.maps = [
          [spaces.length, block.code.length - 1, token.maps.overall],
          [block.code.length - token.value.code.length - 3, block.code.length - 4, token.maps.value, true],
        ];
      }
    } else if (token.type == 'BLOCK') {
      if (token.value.head.length) {
        block.code = `${spaces}${token.value.head.map((piece) => piece[1]).join(' ')}`;
        block.maps = [
          [spaces.length, block.code.length - 1, token.maps.overall],
        ];

        const index = token.value.head.findIndex(piece => piece[0] == 'p');

        if (token.maps.params && index >= 0) {
          const [, interpolation] = token.value.head[index];
          const offset = spaces.length + (index > 0 ? token.value.head.slice(0, index).map(piece => piece[1]).join(' ').length + 1 : 0);

          block.maps.push([offset, offset + interpolation.length - 1, token.maps.params, true]);
        }
      }

      block.code += ' {';

      for (let index = 0; index < token.value.body.length; index++) {
        const conversion = this._covert(token.value.body[index], prefix, indent + 1);

        block.code += index == 0 ? '\n' : '\n\n';

        if (conversion) {
          // TODO: Handle maps
          if (conversion.maps) {
            (block.maps ??= []).push(...conversion.maps.map((map) => /** @type {NonNullable<ManaAssemblyBlock['maps']>[number]} */([
              map[0] + block.code.length,
              map[1] + block.code.length,
              map[2],
              ...map[3] ? [true] : [],
            ])));
          }

          block.code += conversion.code;

          for (const key in conversion.decorators)
            (block.decorators ??= {})[key] = conversion.decorators[key];
        }
      }

      block.code += `${token.value.body.length ? `\n${spaces}` : ' '}}`;

      if (token.value.tail.length) {
        const start = block.code.length;

        block.code += `${token.value.tail.map((piece) => piece[1]).join(' ')}`;
        (block.maps ??= []).push([start, block.code.length - 1, token.maps.overall]);

        const index = token.value.tail.findIndex(piece => piece[0] == 'p');

        if (token.maps.params && index >= 0) {
          const [, interpolation] = token.value.tail[index];
          const offset = start + (index > 0 ? token.value.tail.slice(0, index).map(piece => piece[1]).join(' ').length + 1 : 0);

          block.maps.push([offset, offset + interpolation.length - 1, token.maps.params, true]);
        }
      }

      if (token.tether) {
        for (const link of token.tether) {
          const conversion = this._covert(link, prefix, indent);

          if (conversion) {
            // TODO: Handle maps
            if (conversion.maps) {
              (block.maps ??= []).push(...conversion.maps.map((map) => /** @type {NonNullable<ManaAssemblyBlock['maps']>[number]} */([
                map[0] + block.code.length,
                map[1] + block.code.length,
                map[2],
                ...map[3] ? [true] : [],
              ])));
            }

            block.code += ' ' + conversion.code.trimStart();

            for (const key in conversion.decorators)
              (block.decorators ??= {})[key] = conversion.decorators[key];
          }
        }
      }
    } else
      block.code += `${spaces}${prefix} += ${JSON.stringify(token.value)};`;

    return block;
  }
}
