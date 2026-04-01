/**
 * @import { ManaAssembly, ManaAssemblyBlock, ManaBlockToken, ManaExpressionToken, ManaExtendToken, ManaIncludeToken, ManaPhraseToken, ManaScriptToken, ManaSectionToken, ManaToken } from '#~';
 * @import { ManaTemplate } from '#mana';
 */

import { getPosition, stringify } from '#internal/mana.js';

export default class ManaAssembler {
  /**
   * @private
   * @type {ManaAssembly | undefined}
   */
  _assembly;
  /**
   * @private
   * @type {number}
   */
  _decorator;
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
   * @private
   * @type {string}
   */
  get _decoratorPrefix() {
    return `$decorators_${this._template.uid}`;
  }

  /**
   * @private
   * @type {string}
   */
  get _helperPrefix() {
    return `$helpers_${this._template.uid}`;
  }

  /**
   * @private
   * @type {string}
   */
  get _outputPrefix() {
    return `$output_${this._template.uid}`;
  }

  /**
   * @private
   * @type {string}
   */
  get _templatePrefix() {
    return `$template_${this._template.uid}`;
  }

  /**
   * @param {ManaTemplate} template
   * @param {ManaToken[]} tokens
   */
  constructor(template, tokens) {
    this._template = template;
    this._tokens = tokens;

    this._decorator = 0;
    this._done = false;
  }

  /**
   * @returns {ManaAssembly}
   */
  assemble() {
    return this._assembly ??= this._generate();
  }

  /**
   * @private
   * @param {ManaToken} token
   * @param {number} [indent = 0]
   * @returns {ManaAssemblyBlock?}
   */
  _convert(token, indent = 0) {
    switch (token.type) {
      case 'BLOCK':
        return this._convertBlock(token, indent);
      case 'EXPRESSION':
        return this._convertExpression(token, indent);
      case 'EXTEND':
        return this._convertExtend(token, indent);
      case 'INCLUDE':
        return this._convertInclude(token, indent);
      case 'PHRASE':
        return this._convertPhrase(token, indent);
      case 'SCRIPT':
        return this._convertScript(token, indent);
      case 'SECTION':
        return this._convertSection(token, indent);
      default:
        return this._convertOther(token, indent);
    }
  }

  /**
   * @private
   * @param {ManaBlockToken} token
   * @param {number} indent
   * @returns {ManaAssemblyBlock}
   */
  _convertBlock(token, indent) {
    const spaces = '  '.repeat(indent);
    /** @type {ManaAssemblyBlock} */
    const block = { code: spaces };
    let code = '';
    let skipped = false;

    block.maps = [];

    // Assemble head
    for (let index = 0; index < token.value.head.length; index++) {
      const [placeholder, interpolation] = token.value.head[index];
      const start = ' '.repeat(Math.min(1, index)) + (placeholder == 'p' ? '(' : '');
      const end = /** @type {Record<string, string>} */ ({
        l: ' :',
        p: ')',
      })[placeholder] ?? '';
      const offset = block.code.length + code.length + start.length;

      if (placeholder == 'l' && token.maps.label)
        block.maps.push([offset, offset + interpolation.length - 1, token.maps.label, true]);
      else if (placeholder == 'p' && token.maps.params)
        block.maps.push([offset, offset + interpolation.length - 1, token.maps.params, true]);

      code += start + interpolation + end;
    }

    // Set mappings for head
    if (code) {
      block.maps.push([block.code.length, block.code.length + code.length - 1, token.maps.overall]);
      block.code += code;
    }

    code = code ? ' {' : '{';

    // Assemble body
    for (let index = 0; index < token.value.body.length; index++) {
      const childToken = token.value.body[index];

      if (childToken.type == 'EXTEND')
        continue;

      const childBlock = this._convert(childToken, indent + 1);

      if (childBlock) {
        code += skipped ? '\n\n' : '\n';
        skipped = true;

        if (childBlock.maps) {
          const offset = block.code.length + code.length;

          for (const [start, end, range, precise] of childBlock.maps)
            block.maps.push([start + offset, end + offset, range, precise]);
        }

        for (const key in childBlock.decorators)
          (block.decorators ??= {})[key] = childBlock.decorators[key];

        code += childBlock.code;
      }
    }

    block.code += code + (skipped ? `\n${spaces}}` : ' }');

    code = '';
    skipped = false;

    // Assemble tail
    for (let index = 0; index < token.value.tail.length; index++) {
      const [placeholder, interpolation] = token.value.tail[index];
      const start = /** @type {Record<string, string>} */ ({
        l: ' :',
        p: '(',
      })[placeholder] ?? ' ';
      const end = placeholder == 'p' ? ')' : '';
      const offset = block.code.length + code.length + start.length;

      if (placeholder == 'l' && token.maps.label)
        block.maps.push([offset, offset + interpolation.length - 1, token.maps.label, true]);
      else if (placeholder == 'p' && token.maps.params)
        block.maps.push([offset, offset + interpolation.length - 1, token.maps.params, true]);

      code += start + interpolation + end;
    }

    // Set mappings for tail
    if (code) {
      code += ';';

      block.maps.push([block.code.length + 1, block.code.length + code.length - 1, token.maps.overall]);
      block.code += code;
    }

    code = '';

    // Assemble tethers
    if (token.tether) {
      for (let index = 0; index < token.tether.length; index++) {
        const tether = this._convert(token.tether[index], indent);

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
   * @param {number} indent
   * @returns {ManaAssemblyBlock?}
   */
  _convertExpression(token, indent) {
    if (token.mute)
      return null;

    const spaces = '  '.repeat(indent);
    /** @type {ManaAssemblyBlock} */
    const block = { code: spaces };
    let code = `$echo(`;

    block.maps = [[block.code.length + code.length, block.code.length + code.length + token.value.code.length, token.maps.body, true]];

    code += token.value.code;

    if (token.value.sanitizer) {
      const decoratorIndex = this._decorator++;

      block.decorators = { [decoratorIndex]: token.value.sanitizer };

      code += `, ${this._decoratorPrefix}[${decoratorIndex}]`;
    }

    code += ');';

    block.maps?.push([block.code.length, block.code.length + code.length - 1, token.maps.overall]);
    block.code += code;

    return block;
  }

  /**
   * @param {ManaExtendToken} token
   * @param {number} indent
   * @returns {ManaAssemblyBlock}
   */
  _convertExtend(token, indent) {
    const spaces = '  '.repeat(indent);
    /** @type {ManaAssemblyBlock} */
    const block = { code: spaces };
    let code = '';

    block.maps = [];

    code += `$echo(${this._templatePrefix}.extend(${token.value}`;

    block.maps.push([block.code.length + code.length - token.value.length, block.code.length + code.length - 1, token.maps.value, true]);

    code += '));';

    block.maps.push([block.code.length, block.code.length + code.length - 1, token.maps.overall]);
    block.code += code;

    return block;
  }

  /**
   * @param {ManaIncludeToken} token
   * @param {number} indent
   * @returns {ManaAssemblyBlock}
   */
  _convertInclude(token, indent) {
    const spaces = '  '.repeat(indent);
    /** @type {ManaAssemblyBlock} */
    const block = { code: spaces };
    let code = '';

    block.maps = [];

    code += `$echo(${this._templatePrefix}.include(`;

    for (let index = 0; index < token.value.length; index++) {
      const arg = token.value[index];

      code += ', '.repeat(Math.min(index, 1));

      block.maps.push([block.code.length + code.length, block.code.length + code.length + arg.length - 1, token.maps.params[index], true]);

      code += arg;
    }

    code += '));';

    block.maps.push([block.code.length, block.code.length + code.length - 1, token.maps.overall]);
    block.code += code;

    return block;
  }

  /**
   * @private
   * @param {ManaToken} token
   * @param {number} indent
   * @returns {ManaAssemblyBlock?}
   */
  _convertOther(token, indent) {
    if (!token.value)
      return null;

    return { code: `${'  '.repeat(indent)}$echo(${JSON.stringify(token.value)});` };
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

  /**
   * @private
   * @param {ManaScriptToken} token
   * @param {number} indent
   * @returns {ManaAssemblyBlock?}
   */
  _convertScript(token, indent) {
    if (!token.value)
      return null;

    const spaces = '  '.repeat(indent);
    /** @type {ManaAssemblyBlock} */
    const block = { code: spaces };
    let code = token.value;

    block.maps = [
      [block.code.length, block.code.length + code.length - 1, token.maps.body, true],
      [block.code.length, block.code.length + code.length - 1, token.maps.overall],
    ];
    block.code += code;

    return block;
  }

  /**
   * @private
   * @param {ManaSectionToken} token
   * @param {number} indent
   * @returns {ManaAssemblyBlock?}
   */
  _convertSection(token, indent) {
    return null;
  }

  /**
   * @returns {ManaAssembly}
   */
  _generate(tokens = this._tokens, indent = 0) {
    /** @type {ManaAssembly} */
    const assembly = {
      code: `let ${this._outputPrefix} = '';\n\nfunction $echo(value, decorator = undefined) {\n  ${this._outputPrefix} += decorator\n    ? decorator(${this._helperPrefix}.stringify(value))\n    : ${this._helperPrefix}.stringify(value);\n}`,
      source: this._template.source,
    };

    assembly.state = {
      [this._templatePrefix]: this._template,
      [this._helperPrefix]: { stringify },
    };

    const layoutRegexp = /^SCRIPT|SECTION|YIELD$/;
    const layoutToken = tokens.find(token => token.type == 'EXTEND');

    if (layoutToken)
      tokens = tokens.filter(token => layoutRegexp.test(token.type)).concat(layoutToken);

    for (let index = 0; index < tokens.length; index++) {
      const block = this._convert(tokens[index], indent);

      if (block) {
        assembly.code += `\n\n${block.code}`;

        if (block.maps) {
          const offset = assembly.code.length - block.code.length;

          for (const [start, end, range, precise = false] of block.maps) {
            (assembly.maps ??= []).push({
              template: range,
              target: {
                start: getPosition(assembly.code, start + offset),
                end: getPosition(assembly.code, end + offset),
              },
              precise,
            });
          }
        }

        for (const key in block.decorators)
          (assembly.state[this._decoratorPrefix] ??= {})[key] = block.decorators[key];
      }
    }

    assembly.code += `\n\nreturn ${this._outputPrefix};`;

    return assembly;
  }
}
