/**
 * @import { ManaAppendToken, ManaAssemblerGenerateOptions, ManaAssembly, ManaAssemblyBlock, ManaBlockToken, ManaExpressionToken, ManaExtendToken, ManaIncludeToken, ManaParentToken, ManaPhraseToken, ManaPrependToken, ManaScriptToken, ManaSectionToken, ManaStackToken, ManaToken, ManaYieldToken } from '#~';
 * @import { ManaTemplate } from '#mana';
 */

import { getPosition } from '#internal/mana.js';
import { toLines } from '#util';

export default class ManaAssembler {
  /**
   * @private
   * @type {ManaAssembly | undefined}
   */
  _assembly;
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
    if (!token.value?.body?.length && token.value.params.length < 2)
      return null;

    const spaces = '  '.repeat(indent);
    /** @type {ManaAssemblyBlock} */
    const block = { code: spaces };
    let code = `($subinserts_${this._template.hash}[`;

    block.maps = [];

    {
      const offset = block.code.length + code.length;

      block.maps.push([offset, offset + token.value.params[0].length - 1, token.maps.params[0], true]);
    }

    code += `${token.value.params[0]}] ??= { appends: [], prepends: [] }).appends.push(`;

    if (token.value.body?.length) {
      code += '...(() => {';

      const assembly = this._generate(token.value.body, indent + 1, { mode: 'virtual' });

      code += assembly.code ? '\n' : ' ';

      if (assembly.maps) {
        const offset = block.code.length + code.length;

        for (const map of assembly.maps)
          (block.maps ??= []).push([offset + map.target.start.index, offset + map.target.end.index, map.template, map.precise || undefined]);
      }

      code += `${assembly.code}
${spaces}})());`;
    } else {
      code += `$helpers_${this._template.hash}.stringify(`;

      const offset = block.code.length + code.length;

      block.maps.push([offset, offset + token.value.params[1].length - 1, token.maps.params[1], true]);

      code += `${token.value.params[1]}));`;
    }

    block.maps.push([block.code.length, block.code.length + code.length - 1, token.maps.overall]);
    block.code += code;

    return block;
  }

  /**
   * @private
   * @param {ManaBlockToken} token
   * @param {number} indent
   * @returns {ManaAssemblyBlock?}
   */
  _convertBlock(token, indent) {
    if (!token.value.body.length && !token.tether?.length)
      return null;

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

    let oneliner = false;

    // Assemble body
    {
      const assembly = this._generate(token.value.body, indent + 1, { mode: 'headless' });

      oneliner = toLines(assembly.code).length == 1;
      code = token.value.head.length && oneliner ? '\n' : `${token.value.head.length ? ' ' : ''}{${assembly.code ? '\n' : ''}`;

      if (assembly.maps) {
        const offset = block.code.length + code.length;

        for (const map of assembly.maps)
          (block.maps ??= []).push([offset + map.target.start.index, offset + map.target.end.index, map.template, map.precise || undefined]);
      }

      code += `${assembly.code}${oneliner ? '' : `${assembly.code ? `\n${spaces}` : ' '}}`}`;
      oneliner ||= !assembly.code;

      block.code += code;
    }

    // Assemble tethers
    {
      code = '';

      if (token.tether) {
        for (let index = 0; index < token.tether.length; index++) {
          const tether = this._convert(token.tether[index], indent);

          if (tether) {
            const lines = toLines(tether.code);

            code += oneliner ? '\n' : ' ';
            oneliner = lines.length <= 1;

            const trimmedCode = oneliner ? tether.code : tether.code.trimStart();
            const diff = tether.code.length - trimmedCode.length;

            if (tether.maps) {
              const offset = block.code.length + code.length - diff;

              for (const [start, end, range, precise] of tether.maps)
                block.maps.push([start + offset, end + offset, range, precise]);
            }

            code += trimmedCode;
          }
        }
      }

      block.code += code;
    }

    // Assemble tail
    {
      oneliner = !!token.value.tail.length;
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

    block.maps = [[block.code.length + code.length, block.code.length + code.length + token.value.length, token.maps.body, true]];

    code += `${token.value}${token.safe ? ', true' : ''});`;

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

    code += `$extension_${this._template.hash} ??= [`;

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

    code += `$echo($template_${this._template.hash}.include(`;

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
    let code = `$buffer_${this._template.hash}.push({ __kind__: 'parent' });`;

    block.maps = [[block.code.length, block.code.length + code.length - 1, token.maps.overall]];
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
    if (!token.value.body?.length && token.value.params.length < 2)
      return null;

    const spaces = '  '.repeat(indent);
    /** @type {ManaAssemblyBlock} */
    const block = { code: spaces };
    let code = `($subinserts_${this._template.hash}[`;

    block.maps = [];

    {
      const offset = block.code.length + code.length;

      block.maps.push([offset, offset + token.value.params[0].length - 1, token.maps.params[0], true]);
    }

    code += `${token.value.params[0]}] ??= { appends: [], prepends: [] }).prepends.unshift(`;

    if (token.value.body?.length) {
      code += '...(() => {';

      const assembly = this._generate(token.value.body, indent + 1, { mode: 'virtual' });

      code += assembly.code ? '\n' : ' ';

      if (assembly.maps) {
        const offset = block.code.length + code.length;

        for (const map of assembly.maps)
          (block.maps ??= []).push([offset + map.target.start.index, offset + map.target.end.index, map.template, map.precise || undefined]);
      }

      code += `${assembly.code}
${spaces}})());`;
    } else {
      code += `$helpers_${this._template.hash}.stringify(`;

      const offset = block.code.length + code.length;

      block.maps.push([offset, offset + token.value.params[1].length - 1, token.maps.params[1], true]);

      code += `${token.value.params[1]}));`;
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
    let code = `$subsections_${this._template.hash}[`;

    block.maps = [];

    {
      const offset = block.code.length + code.length;

      block.maps.push([offset, offset + token.value.params[0].length - 1, token.maps.params[0], true]);
    }

    code += `${token.value.params[0]}] = `;

    if (token.value.body) {
      const assembly = this._generate(token.value.body, indent + 1, { mode: 'virtual' });

      code += `(() => {
`;

      if (assembly.maps) {
        const offset = block.code.length + code.length;

        for (const map of assembly.maps)
          (block.maps ??= []).push([offset + map.target.start.index, offset + map.target.end.index, map.template, map.precise || undefined]);
      }

      code += `${assembly.code}
${spaces}})();`;
    } else {
      code += `[$helpers_${this._template.hash}.stringify(`;

      const offset = block.code.length + code.length;

      block.maps.push([offset, offset + token.value.params[1].length - 1, token.maps.params[1], true]);

      code += `${token.value.params[1]})];`;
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

    code += `$buffer_${this._template.hash}.push({ __kind__: 'stack', args: [`;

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

    code += `$buffer_${this._template.hash}.push({ __kind__: 'yield', args: [`;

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
    const assembly = { code: '' };

    if (mode != 'headless')
      assembly.code += `${spaces}let $buffer_${this._template.hash} = [];`;

    if (mode == 'actual') {
      assembly.code += `${assembly.code ? '\n' : ''}${spaces}let $extension_${this._template.hash};

${spaces}function $converge_${this._template.hash} (section = [], parent = '') {
${spaces}  let result = '';

${spaces}  for (const segment of section) {
${spaces}    if (typeof segment == 'object' && segment) {
${spaces}      if (segment.__kind__ == 'parent')
${spaces}        result += parent;
${spaces}    } else
${spaces}      result += segment;
${spaces}  }

${spaces}  return result;
${spaces}}

${spaces}function $yield_${this._template.hash} (name, fallback = '') {
${spaces}  if (!Object.hasOwn($sections_${this._template.hash}, name))
${spaces}    return $helpers_${this._template.hash}.stringify(fallback);

${spaces}  return $sections_${this._template.hash}[name].reduce(
${spaces}    (carry, section) => $converge_${this._template.hash}(section, carry),
${spaces}    $converge_${this._template.hash}($subsections_${this._template.hash}[name]),
${spaces}  );
${spaces}}

${spaces}function $stack_${this._template.hash} (name) {
${spaces}  if(!Object.hasOwn($inserts_${this._template.hash}, name) && !Object.hasOwn($subinserts_${this._template.hash}, name))
${spaces}    return '';

${spaces}  return [
${spaces}    $inserts_${this._template.hash}[name]?.prepends?.flat()?.join('\\n'),
${spaces}    $subinserts_${this._template.hash}[name]?.prepends?.join('\\n'),
${spaces}    $subinserts_${this._template.hash}[name]?.appends?.join('\\n'),
${spaces}    $inserts_${this._template.hash}[name]?.appends?.flat()?.join('\\n'),
${spaces}  ].filter(Boolean).join('\\n');
${spaces}}`;
    }

    if (mode != 'headless') {
      assembly.code += `${assembly.code ? '\n\n' : ''}${spaces}function $echo (value, safe = false) {
${spaces}  let chain = [
${spaces}    'stringify',
${spaces}    ...(safe ? ['encodeHtmlEntities'] : []),
${spaces}  ];

${spaces}  $buffer_${this._template.hash}.push(chain.reduce((carry, item) => $helpers_${this._template.hash}[item](carry), value));
${spaces}}`;
    }

    let island = true;

    for (let index = 0; index < tokens.length; index++) {
      const token = tokens[index];
      const block = this._convert(token, indent);

      if (block) {
        const other = /^APPEND|BLOCK|EXTEND|PARENT|PREPEND|SCRIPT|SECTION|STACK|YIELD$/.test(token.type);

        if (assembly.code)
          assembly.code += island || other ? '\n\n' : '\n';

        island = other;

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
      }
    }

    if (mode == 'actual') {
      assembly.code += `${assembly.code ? '\n\n' : ''}${spaces}if ($extension_${this._template.hash}) {
${spaces}  const options = { sections: {}, inserts: {} };

${spaces}  for (const name in $sections_${this._template.hash})
${spaces}    options.sections[name] = [...$sections_${this._template.hash}[name]];

${spaces}  for (const name in $subsections_${this._template.hash})
${spaces}    (options.sections[name] ??= []).unshift($subsections_${this._template.hash}[name]);

${spaces}  for (const name in $inserts_${this._template.hash}) {
${spaces}    options.inserts[name] = {
${spaces}      appends: [...$inserts_${this._template.hash}[name].appends],
${spaces}      prepends: [...$inserts_${this._template.hash}[name].prepends],
${spaces}    };
${spaces}  }

${spaces}  for (const name in $subinserts_${this._template.hash}) {
${spaces}    options.inserts[name] ??= { appends: [], prepends: [] };
${spaces}    options.inserts[name].appends.push(...$subinserts_${this._template.hash}[name].appends);
${spaces}    options.inserts[name].prepends.unshift(...$subinserts_${this._template.hash}[name].prepends);
${spaces}  }

${spaces}  $buffer_${this._template.hash} = [
${spaces}    $template_${this._template.hash}.extend($extension_${this._template.hash}[0], {
${spaces}      ...$extension_${this._template.hash}[1],
${spaces}      ...options,
${spaces}    }),
${spaces}  ];
${spaces}}

${spaces}let $output_${this._template.hash} = '';

${spaces}for (const segment of $buffer_${this._template.hash}) {
${spaces}  if (typeof segment == 'object' && segment) {
${spaces}    if (segment.__kind__ == 'yield')
${spaces}      $output_${this._template.hash} += $yield_${this._template.hash}(...segment.args);
${spaces}    else if (segment.__kind__ == 'stack')
${spaces}      $output_${this._template.hash} += $stack_${this._template.hash}(...segment.args);
${spaces}  } else
${spaces}    $output_${this._template.hash} += segment;
${spaces}}`;
    }

    if (mode != 'headless')
      assembly.code += `${assembly.code ? '\n\n' : ''}${spaces}${mode == 'actual' ? '$output_' : 'return $buffer_'}${this._template.hash};`;

    return assembly;
  }
}
