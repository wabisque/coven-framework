/**
 * @import { ManaAssembly, ManaAssemblyBlock, ManaBlockToken, ManaEscapeToken, ManaExpressionToken, ManaLiteralToken, ManaPhraseToken, ManaToken } from '#~';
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
        const block = this._convert(this._tokens[index], this._assembly.prefix);

        if (block) {
          this._assembly.code += `\n\n${block.code}`;

          if (block.maps) {
            const offset = this._assembly.code.length - block.code.length;

            for (const [start, end, range, precise = false] of block.maps) {
              this._assembly.maps.push({
                template: range,
                target: {
                  start: getPosition(this._assembly.code, start + offset),
                  end: getPosition(this._assembly.code, end + offset),
                },
                precise,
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
   * @param {ManaToken} token
   * @param {string} prefix
   * @param {number} [indent = 0]
   * @returns {ManaAssemblyBlock?}
   */
  _convert(token, prefix, indent = 0) {
    switch (token.type) {
      case 'BLOCK':
        return this._convertBlock(token, prefix, indent);
      case 'EXPRESSION':
        return this._convertExpression(token, prefix, indent);
      case 'PHRASE':
        return this._convertPhrase(token, indent);
      default:
        return this._convertOther(token, prefix, indent);
    }
  }

  /**
   * @private
   * @param {string} prefix
   * @param {ManaBlockToken} token
   * @param {number} indent
   * @returns {ManaAssemblyBlock}
   */
  _convertBlock(token, prefix, indent) {
    const spaces = '  '.repeat(indent);
    /** @type {ManaAssemblyBlock} */
    const block = { code: spaces };
    let code = '';
    let skipped = false;

    block.maps = [];

    for (let index = 0; index < token.value.head.length; index++) {
      const [placeholder, interpolation] = token.value.head[index];
      const start = ' '.repeat(Math.min(1, index));
      const end = placeholder == 'l' ? ' :' : '';
      const offset = block.code.length + code.length + start.length;

      if (placeholder == 'l' && token.maps.label)
        block.maps.push([offset, offset + interpolation.length - 1, token.maps.label, true]);
      else if (placeholder == 'p' && token.maps.params)
        block.maps.push([offset, offset + interpolation.length - 1, token.maps.params, true]);

      code += start + interpolation + end;
    }

    if (code) {
      block.maps.push([block.code.length, block.code.length + code.length - 1, token.maps.overall]);
      block.code += code;
    }

    code = code ? ' {' : '{';

    for (let index = 0; index < token.value.body.length; index++) {
      const child = this._convert(token.value.body[index], prefix, indent + 1);

      if (child) {
        code += skipped ? '\n\n' : '\n';
        skipped = true;

        if (child.maps) {
          const offset = block.code.length + code.length;

          for (const [start, end, range, precise] of child.maps)
            block.maps.push([start + offset, end + offset, range, precise]);
        }

        for (const key in child.decorators)
          (block.decorators ??= {})[key] = child.decorators[key];

        code += child.code;
      }
    }

    block.code += code + (skipped ? `\n${spaces}}` : ' }');

    code = '';
    skipped = false;

    for (let index = 0; index < token.value.tail.length; index++) {
      const [placeholder, interpolation] = token.value.tail[index];
      const start = ' ' + (placeholder == 'l' ? ' :' : '');
      const offset = block.code.length + code.length + start.length;

      if (placeholder == 'l' && token.maps.label)
        block.maps.push([offset, offset + interpolation.length - 1, token.maps.label, true]);
      else if (placeholder == 'p' && token.maps.params)
        block.maps.push([offset, offset + interpolation.length - 1, token.maps.params, true]);

      code += start + interpolation;
    }

    if (code) {
      code += ';';

      block.maps.push([block.code.length + 1, block.code.length + code.length - 1, token.maps.overall]);
      block.code += code;
    }

    code = '';

    if (token.tether) {
      for (let index = 0; index < token.tether.length; index++) {
        const tether = this._convert(token.tether[index], prefix, indent);

        if (tether) {
          code += (code && code.endsWith(';') || block.code.endsWith(';')) ? '\n' : ' ';

          if (tether.maps) {
            const offset = block.code.length + code.length;

            for (const [start, end, range, precise] of tether.maps)
              block.maps.push([start + offset, end + offset, range, precise]);
          }

          for (const key in tether.decorators)
            (block.decorators ??= {})[key] = tether.decorators[key];

          code += tether.code;
        }
      }
    }

    block.code += code;

    return block;
  }

  /**
   * @private
   * @param {ManaExpressionToken} token
   * @param {string} prefix
   * @param {number} indent
   * @returns {ManaAssemblyBlock?}
   */
  _convertExpression(token, prefix, indent) {
    if (token.mute)
      return null;

    const namespace = generatePrefix('$decorators_');
    const spaces = '  '.repeat(indent);
    /** @type {ManaAssemblyBlock} */
    const block = { code: spaces };
    let code = `${prefix} += ${namespace}.reduce((carry, decorator) => decorator(carry), (`;

    block.decorators = { [namespace]: token.value.decorators };
    block.maps = [[block.code.length + code.length, block.code.length + code.length + token.value.code.length, token.maps.value, true]];

    code += `${token.value.code}));`;

    block.maps?.push([block.code.length, block.code.length + code.length - 1, token.maps.overall]);
    block.code += code;

    return block;
  }

  /**
   * @private
   * @param {ManaToken} token
   * @param {string} prefix
   * @param {number} indent
   * @returns {ManaAssemblyBlock?}
   */
  _convertOther(token, prefix, indent) {
    if (!token.value)
      return null;

    return { code: `${'  '.repeat(indent)}${prefix} += ${JSON.stringify(token.value)};` };
  }

  /**
   * @private
   * @param {ManaPhraseToken} token
   * @param {number} indent
   * @returns {ManaAssemblyBlock}
   */
  _convertPhrase(token, indent) {
    const spaces = '  '.repeat(indent);
    /** @type {ManaAssemblyBlock} */
    const block = { code: spaces };
    let code = '';

    block.maps = [];

    for (let index = 0; index < token.value.length; index++) {
      const [placeholder, interpolation] = token.value[index];
      const padding = Math.min(1, index);
      const offset = block.code.length + code.length + padding;

      if (placeholder == 'p' && token.maps.params)
        block.maps.push([offset, offset + interpolation.length - 1, token.maps.params, true]);

      code += ' '.repeat(padding) + interpolation;
    }

    code += ';';

    block.maps.push([block.code.length, block.code.length + code.length - 1, token.maps.overall]);
    block.code += code;

    return block;
  }
}
