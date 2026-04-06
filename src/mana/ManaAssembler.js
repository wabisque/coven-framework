/**
 * @import { ManaAppendToken, ManaAssemblerGenerateOptions, ManaAssemblerOptions, ManaAssembly, ManaAssemblyBlock, ManaBlockToken, ManaExpressionToken, ManaExtendToken, ManaIncludeToken, ManaParentToken, ManaPhraseToken, ManaPrependToken, ManaScriptToken, ManaSectionGenerator, ManaSectionToken, ManaStackToken, ManaToken, ManaYieldToken } from '#~';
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
   * @type {Record<string, string[][]>}
   */
  _inserts;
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
  get _bufferPrefix() {
    return `$buffer_${this._template.uid}`;
  }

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
  get _insertPrefix() {
    return `$inserts_${this._template.uid}`;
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
  get _stackPrefix() {
    return `$stack_${this._template.uid}`;
  }

  /**
   * @private
   * @type {string}
   */
  get _subinsertPrefix() {
    return `$subinserts_${this._template.uid}`;
  }

  /**
   * @private
   * @type {string}
   */
  get _subsectionPrefix() {
    return `$subsections_${this._template.uid}`;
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
    let { sections = {}, inserts = {} } = options;

    this._template = template;
    this._tokens = tokens;
    this._sections = sections;
    this._inserts = inserts;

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
      case 'APPEND':
        return this._convertAppend(token, indent);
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
      case 'PREPEND':
        return this._convertPrepend(token, indent);
      case 'SCRIPT':
        return this._convertScript(token, indent);
      case 'SECTION':
        return this._convertSection(token, indent);
      case 'STACK':
        return this._convertStack(token, indent);
      case 'YIELD':
        return this._convertYield(token, indent);
      default:
        return this._convertOther(token, indent);
    }
  }

  /**
   * @private
   * @param {ManaAppendToken} token
   * @param {number} indent
   * @returns {ManaAssemblyBlock?}
   */
  _convertAppend(token, indent) {
    const spaces = '  '.repeat(indent);
    /** @type {ManaAssemblyBlock} */
    const block = { code: spaces };
    let code = `(${this._subinsertPrefix}[`;

    block.maps = [];

    {
      const offset = block.code.length + code.length;

      block.maps.push([offset, offset + token.value.params[0].length - 1, token.maps.params[0], true]);
    }

    code += `${token.value.params[0]}] ??= { appends: [], prepends: [] }).appends.push((() => `;

    if (token.value.body) {
      code += '{';

      const assembly = this._generate(token.value.body, indent + 1);

      code += assembly.code ? '\n' : ' ';

      if (assembly.maps) {
        const offset = block.code.length + code.length;

        for (const map of assembly.maps)
          (block.maps ??= []).push([offset + map.target.start.index, offset + map.target.end.index, map.template, map.precise || undefined]);
      }

      if (assembly.state?.[this._decoratorPrefix])
        block.decorators = assembly.state[this._decoratorPrefix];

      code += `${assembly.code}
${spaces}})());`;
    } else {
      code += `${this._helperPrefix}.stringify(`;

      const offset = block.code.length + code.length;

      block.maps.push([offset, offset + token.value.params[1].length - 1, token.maps.params[1], true]);

      code += `${token.value.params[1]}))());`;
    }

    block.maps.push([block.code.length, block.code.length + code.length - 1, token.maps.overall]);
    block.code += code;

    return block;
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

    // Assemble head
    {
      block.maps = [];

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

      if (code) {
        block.maps.push([block.code.length, block.code.length + code.length - 1, token.maps.overall]);
        block.code += code;
      }
    }

    // Assemble body
    {
      code = code ? ' {' : '{';

      const assembly = this._generate(token.value.body, indent + 1, { mode: 'headless' });

      code += assembly.code ? `\n` : ' ';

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

    // Assemble tail
    {
      code = '';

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

      if (code) {
        code += ';';

        block.maps.push([block.code.length + 1, block.code.length + code.length - 1, token.maps.overall]);
        block.code += code;
      }
    }

    // Assemble tethers
    {
      code = '';

      if (token.tether) {
        for (let index = 0; index < token.tether.length; index++) {
          const tether = this._convert(token.tether[index], indent);

          if (tether) {
            code += ' ';

            const trimmedCode = tether.code.trimStart();
            const diff = tether.code.length - trimmedCode.length;

            if (tether.maps) {
              const offset = block.code.length + code.length - diff;

              for (const [start, end, range, precise] of tether.maps)
                block.maps.push([start + offset, end + offset, range, precise]);
            }

            for (const key in tether.decorators)
              (block.decorators ??= {})[key] = tether.decorators[key];

            code += trimmedCode;
          }
        }
      }

      block.code += code;
    }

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
    let code = `${this._bufferPrefix}.push({ __kind__: 'parent' });`;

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
   * @param {ManaPrependToken} token
   * @param {number} indent
   * @returns {ManaAssemblyBlock?}
   */
  _convertPrepend(token, indent) {
    const spaces = '  '.repeat(indent);
    /** @type {ManaAssemblyBlock} */
    const block = { code: spaces };
    let code = `(${this._subinsertPrefix}[`;

    block.maps = [];

    {
      const offset = block.code.length + code.length;

      block.maps.push([offset, offset + token.value.params[0].length - 1, token.maps.params[0], true]);
    }

    code += `${token.value.params[0]}] ??= { appends: [], prepends: [] }).prepends.unshift((() => `;

    if (token.value.body) {
      const assembly = this._generate(token.value.body, indent + 1);

      code += assembly.code ? '{\n' : '{ ';

      if (assembly.maps) {
        const offset = block.code.length + code.length;

        for (const map of assembly.maps)
          (block.maps ??= []).push([offset + map.target.start.index, offset + map.target.end.index, map.template, map.precise || undefined]);
      }

      if (assembly.state?.[this._decoratorPrefix])
        block.decorators = assembly.state[this._decoratorPrefix];

      code += `${assembly.code}
${spaces}})());`;
    } else {
      code += `${this._helperPrefix}.stringify(`;

      const offset = block.code.length + code.length;

      block.maps.push([offset, offset + token.value.params[1].length - 1, token.maps.params[1], true]);

      code += `${token.value.params[1]}))());`;
    }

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
    let code = `${this._subsectionPrefix}[`;

    block.maps = [];

    {
      const offset = block.code.length + code.length;

      block.maps.push([offset, offset + token.value.params[0].length - 1, token.maps.params[0], true]);
    }

    code += `${token.value.params[0]}] = (() => {
`;

    if (token.value.body) {
      code += `${spaces}  let ${this._bufferPrefix};

${spaces}  return ${this._parentPrefix} => {
${spaces}    ${this._bufferPrefix} ??= (() => {`;

      const assembly = this._generate(token.value.body, indent + 3, { mode: 'virtual' });

      code += assembly.code ? '\n' : ' ';

      if (assembly.maps) {
        const offset = block.code.length + code.length;

        for (const map of assembly.maps)
          (block.maps ??= []).push([offset + map.target.start.index, offset + map.target.end.index, map.template, map.precise || undefined]);
      }

      if (assembly.state?.[this._decoratorPrefix])
        block.decorators = assembly.state[this._decoratorPrefix];

      code += `${assembly.code}
${spaces}    })();

${spaces}    let ${this._outputPrefix} = '';

${spaces}    for (const segment of ${this._bufferPrefix}) {
${spaces}      if (typeof segment == 'object' && segment) {
${spaces}        if (segment.__kind__ == 'parent')
${spaces}          ${this._outputPrefix} += ${this._parentPrefix}?.() ?? '';
${spaces}      } else
${spaces}        ${this._outputPrefix} += segment;
${spaces}    }

${spaces}    return ${this._outputPrefix};
${spaces}  }
${spaces}})();`;
    } else {
      code += `${spaces}  let ${this._bufferPrefix};

${spaces}  return () => (${this._bufferPrefix} ??= ${this._helperPrefix}.stringify(`;

      const offset = block.code.length + code.length;

      block.maps.push([offset, offset + token.value.params[1].length - 1, token.maps.params[1], true]);

      code += `${token.value.params[1]}));
${spaces}})();`;
    }

    block.maps.push([block.code.length, block.code.length + code.length - 1, token.maps.overall]);
    block.code += code;

    return block;
  }

  /**
   * @param {ManaStackToken} token
   * @param {number} indent
   * @returns {ManaAssemblyBlock}
   */
  _convertStack(token, indent) {
    const spaces = '  '.repeat(indent);
    /** @type {ManaAssemblyBlock} */
    const block = { code: spaces };
    let code = '';

    block.maps = [];

    code += `${this._bufferPrefix}.push({ __kind__: 'stack', args: [`;

    const offset = block.code.length + code.length;

    block.maps.push([offset, offset + token.value.length - 1, token.maps.params, true]);

    code += `${token.value}] });`;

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

    code += `${this._bufferPrefix}.push({ __kind__: 'yield', args: [`;

    for (let index = 0; index < token.value.length; index++) {
      const arg = token.value[index];

      code += ', '.repeat(Math.min(index, 1));

      if (arg) {
        const offset = block.code.length + code.length;

        block.maps.push([offset, offset + arg.length - 1, token.maps.params[index], true]);
      }

      code += arg;
    }

    code += '] });';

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
      assembly.code += `${spaces}let ${this._bufferPrefix} = [];`;

    if (mode == 'actual') {
      assembly.code += `${assembly.code ? '\n' : ''}${spaces}let ${this._extensionPrefix};

${spaces}function ${this._yieldPrefix} (name, fallback = '') {
${spaces}  if (!Object.hasOwn(${this._sectionPrefix}, name))
${spaces}    return ${this._helperPrefix}.stringify(fallback);

${spaces}  return ${this._sectionPrefix}[name].reduce((carry, section) => () => section(carry), ${this._subsectionPrefix}[name])();
${spaces}}

${spaces}function ${this._stackPrefix} (name) {
${spaces}  if(!Object.hasOwn(${this._insertPrefix}, name) && !Object.hasOwn(${this._subinsertPrefix}, name))
${spaces}    return '';

${spaces}  return [
${spaces}    ${this._insertPrefix}[name]?.prepends?.flat()?.join('\\n'),
${spaces}    ${this._subinsertPrefix}[name]?.prepends?.join('\\n'),
${spaces}    ${this._subinsertPrefix}[name]?.appends?.join('\\n'),
${spaces}    ${this._insertPrefix}[name]?.appends?.flat()?.join('\\n'),
${spaces}  ].filter(Boolean).join('\\n');
${spaces}}`;
    }

    if (mode != 'headless') {
      assembly.code += `${assembly.code ? '\n\n' : ''}${spaces}function $echo (value, decorator = undefined) {
${spaces}  ${this._bufferPrefix}.push(decorator
${spaces}    ? decorator(${this._helperPrefix}.stringify(value))
${spaces}    : ${this._helperPrefix}.stringify(value));
${spaces}}`;
    }

    assembly.state = {
      [this._templatePrefix]: this._template,
      [this._helperPrefix]: { stringify },
      [this._sectionPrefix]: mode != 'actual' ? {} : this._sections,
      [this._insertPrefix]: mode != 'actual' ? {} : this._inserts,
      [this._subsectionPrefix]: {},
      [this._subinsertPrefix]: {},
    };

    for (let index = 0; index < tokens.length; index++) {
      const token = tokens[index];
      const block = this._convert(token, indent);

      if (block) {
        const island = /^APPEND|BLOCK|PREPEND|SCRIPT|SECTION|STACK|YIELD$/.test(token.type);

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

    if (mode == 'actual') {
      assembly.code += `${assembly.code ? '\n\n' : ''}${spaces}if (${this._extensionPrefix}) {
${spaces}  const options = { sections: {}, inserts: {} };

${spaces}  for (const name in ${this._sectionPrefix})
${spaces}    options.sections[name] = [...${this._sectionPrefix}[name]];

${spaces}  for (const name in ${this._subsectionPrefix})
${spaces}    (options.sections[name] ??= []).unshift(${this._subsectionPrefix}[name]);

${spaces}  for (const name in ${this._insertPrefix})
${spaces}    options.inserts[name] = { appends: [...${this._insertPrefix}[name].appends], prepends: [...${this._insertPrefix}[name].prepends] };

${spaces}  for (const name in ${this._subinsertPrefix}) {
${spaces}    options.inserts[name] ??= { appends: [], prepends: [] };
${spaces}    options.inserts[name].appends.push(...${this._subinsertPrefix}[name].appends);
${spaces}    options.inserts[name].prepends.unshift(...${this._subinsertPrefix}[name].prepends);
${spaces}  }

${spaces}  ${this._bufferPrefix} = [${this._templatePrefix}.extend(${this._extensionPrefix}[0],  { ...${this._extensionPrefix}[1], ...options })];
${spaces}}

${spaces}let ${this._outputPrefix} = '';

${spaces}for (const segment of ${this._bufferPrefix}) {
${spaces}  if (typeof segment == 'object' && segment) {
${spaces}    if (segment.__kind__ == 'yield')
${spaces}      ${this._outputPrefix} += ${this._yieldPrefix}(...segment.args);
${spaces}    else if (segment.__kind__ == 'stack')
${spaces}      ${this._outputPrefix} += ${this._stackPrefix}(...segment.args);
${spaces}  } else
${spaces}    ${this._outputPrefix} += segment;
${spaces}}`;
    }

    if (mode != 'headless')
      assembly.code += `${assembly.code ? '\n\n' : ''}${spaces}return ${mode == 'actual' ? this._outputPrefix : this._bufferPrefix};`;

    return assembly;
  }
}
