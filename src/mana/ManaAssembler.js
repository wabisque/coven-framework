/**
 * @import { ManaAssemblerGenerateOptions, ManaAssemblerOptions, ManaAssembly, ManaAssemblyBlock, ManaBlockToken, ManaExpressionToken, ManaExtendToken, ManaIncludeToken, ManaParentToken, ManaPhraseToken, ManaScriptToken, ManaSectionGenerator, ManaSectionToken, ManaToken, ManaYieldToken } from '#~';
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
   * @type {Record<string, ManaSectionGenerator[]>}
   */
  _sections;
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
  get _extensionPrefix() {
    return `$extension_${this._template.uid}`;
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
  get _parentPrefix() {
    return `$parent_${this._template.uid}`;
  }

  /**
   * @private
   * @type {string}
   */
  get _sectionPrefix() {
    return `$sections_${this._template.uid}`;
  }

  /**
   * @private
   * @type {string}
   */
  get _templatePrefix() {
    return `$template_${this._template.uid}`;
  }

  /**
   * @private
   * @type {string}
   */
  get _yieldPrefix() {
    return `$yield_${this._template.uid}`;
  }

  /**
   * @param {ManaTemplate} template
   * @param {ManaToken[]} tokens
   * @param {ManaAssemblerOptions} [options = {}]
   */
  constructor(template, tokens, options = {}) {
    let { sections = {} } = options;

    this._template = template;
    this._tokens = tokens;
    this._sections = sections;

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
      case 'PARENT':
        return this._convertParent(token, indent);
      case 'PHRASE':
        return this._convertPhrase(token, indent);
      case 'SCRIPT':
        return this._convertScript(token, indent);
      case 'SECTION':
        return this._convertSection(token, indent);
      case 'YIELD':
        return this._convertYield(token, indent);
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

    // Assemble body
    {
      code = code ? ' {' : '{';

      const assembly = this._generate(token.value.body, indent + 1, { mode: 'headless' });

      code += assembly.code ? `\n${spaces}  ` : ' ';

      if (assembly.maps) {
        const offset = block.code.length + code.length;

        for (const map of assembly.maps)
          (block.maps ??= []).push([offset + map.target.start.index, offset + map.target.end.index, map.template, map.precise || undefined]);
      }

      if (assembly.state?.[this._decoratorPrefix])
        block.decorators = assembly.state[this._decoratorPrefix];

      code += `${assembly.code ? `${assembly.code}\n${spaces}` : ''}}`;

      block.code += code;
    }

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

    code += `${this._extensionPrefix} ??= [`;

    for (let index = 0; index < token.value.length; index++) {
      const arg = token.value[index];

      code += ', '.repeat(Math.min(index, 1));

      if (arg) {
        const offset = block.code.length + code.length;

        block.maps.push([offset, offset + arg.length - 1, token.maps.params[index], true]);
      }

      code += arg;
    }

    code += '];';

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

      if (arg) {
        const offset = block.code.length + code.length;

        block.maps.push([offset, offset + arg.length - 1, token.maps.params[index], true]);
      }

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
   * @param {ManaParentToken} token
   * @param {number} indent
   * @returns {ManaAssemblyBlock?}
   */
  _convertParent(token, indent) {
    const spaces = '  '.repeat(indent);
    /** @type {ManaAssemblyBlock} */
    const block = { code: spaces };
    let code = `$echo(${this._parentPrefix}?.());`;

    block.maps = [
      [block.code.length, block.code.length + code.length - 1, token.maps.overall],
    ];
    block.code += code;

    return block;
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
    const spaces = '  '.repeat(indent);
    /** @type {ManaAssemblyBlock} */
    const block = { code: spaces };
    let code = `(${this._sectionPrefix}[`;

    block.maps = [];

    {
      const offset = block.code.length + code.length;

      block.maps.push([offset, offset + token.value.params[0].length - 1, token.maps.params[0], true]);
    }

    code += `${token.value.params[0]}] ??= []).unshift(`;

    if (token.value.body) {
      code += `${this._parentPrefix} => {\n${spaces}  `;

      const assembly = this._generate(token.value.body, indent + 1, { mode: 'virtual' });

      if (assembly.maps) {
        const offset = block.code.length + code.length;

        for (const map of assembly.maps)
          (block.maps ??= []).push([offset + map.target.start.index, offset + map.target.end.index, map.template, map.precise || undefined]);
      }

      if (assembly.state?.[this._decoratorPrefix])
        block.decorators = assembly.state[this._decoratorPrefix];

      code += `${assembly.code}\n${spaces}}`;
    } else {
      code += `() => ${this._helperPrefix}.stringify(`;

      const offset = block.code.length + code.length;

      block.maps.push([offset, offset + token.value.params[1].length - 1, token.maps.params[1], true]);

      code += `${token.value.params[1]})`;
    }

    code += `);`;

    block.maps.push([block.code.length, block.code.length + code.length - 1, token.maps.overall]);
    block.code += code;

    return block;
  }

  /**
   * @param {ManaYieldToken} token
   * @param {number} indent
   * @returns {ManaAssemblyBlock}
   */
  _convertYield(token, indent) {
    const spaces = '  '.repeat(indent);
    /** @type {ManaAssemblyBlock} */
    const block = { code: spaces };
    let code = '';

    block.maps = [];

    code += `$echo(${this._yieldPrefix}(`;

    for (let index = 0; index < token.value.length; index++) {
      const arg = token.value[index];

      code += ', '.repeat(Math.min(index, 1));

      if (arg) {
        const offset = block.code.length + code.length;

        block.maps.push([offset, offset + arg.length - 1, token.maps.params[index], true]);
      }

      code += arg;
    }

    code += '));';

    block.maps.push([block.code.length, block.code.length + code.length - 1, token.maps.overall]);
    block.code += code;

    return block;
  }

  /**
   * @param {ManaToken[]} [tokens = this._tokens]
   * @param {number} [indent = 0]
   * @param {ManaAssemblerGenerateOptions} [options = {}] 
   * @returns {ManaAssembly}
   */
  _generate(tokens = this._tokens, indent = 0, options = {}) {
    let { mode = 'actual' } = options;
    const spaces = '  '.repeat(indent);
    /** @type {ManaAssembly} */
    const assembly = {
      code: '',
      source: this._template.source,
    };

    if (mode != 'headless')
      assembly.code += `${spaces}let ${this._outputPrefix} = '';`;

    if (mode == 'actual')
      assembly.code += `${assembly.code ? '\n' : ''}${spaces}let ${this._extensionPrefix};\n\n${spaces}function ${this._yieldPrefix} (name, fallback = '') {\n${spaces}  if (!Object.hasOwn(${this._sectionPrefix}, name))\n${spaces}    return ${this._helperPrefix}.stringify(fallback);\n\n${spaces}  return ${this._sectionPrefix}[name]?.reduce((carry, section) => () => section(carry), undefined)?.()\n${spaces}    ?? ${this._helperPrefix}.stringify(fallback);\n${spaces}}\n`;

    if (mode != 'headless')
      assembly.code += `${assembly.code ? '\n\n' : ''}${spaces}function $echo (value, decorator = undefined) {\n${spaces}  ${this._outputPrefix} += decorator\n${spaces}    ? decorator(${this._helperPrefix}.stringify(value))\n${spaces}    : ${this._helperPrefix}.stringify(value);\n${spaces}}`;

    assembly.state = {
      [this._templatePrefix]: this._template,
      [this._helperPrefix]: { stringify },
      [this._sectionPrefix]: mode != 'actual' ? {} : this._sections,
    };

    for (let index = 0; index < tokens.length; index++) {
      const token = tokens[index];
      const block = this._convert(token, indent);

      if (block) {
        const island = /^BLOCK|SCRIPT|SECTION|YIELD$/.test(token.type);
        if (assembly.code)
          assembly.code += island || index == 0 && assembly.code ? '\n\n' : '\n';

        assembly.code += block.code;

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

        assembly.code += island ? '\n' : '';
      }
    }

    if (mode == 'actual')
      assembly.code += `${assembly.code ? '\n\n' : ''}${spaces}if (${this._extensionPrefix}) {\n${spaces}  ${this._outputPrefix} = ${this._templatePrefix}.extend(\n${spaces}    ${this._extensionPrefix}[0],\n${spaces}    { ...${this._extensionPrefix}[1], sections: ${this._sectionPrefix} }\n${spaces}  );\n${spaces}}`;

    if (mode != 'headless')
      assembly.code += `${assembly.code ? '\n\n' : ''}${spaces}return ${this._outputPrefix};`;

    assembly.code = assembly.code.trim();

    return assembly;
  }
}
