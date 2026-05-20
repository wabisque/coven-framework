import { toLines } from '@ighx/util';
import type { ManaAppendToken, ManaAssemblerGenerateOptions, ManaAssembly, ManaAssemblyBlock, ManaBlockToken, ManaExpressionToken, ManaExtendToken, ManaIncludeToken, ManaParentToken, ManaPhraseToken, ManaPrependToken, ManaScriptToken, ManaSectionToken, ManaStackToken, ManaToken, ManaYieldToken } from '#!';
import { getPosition } from '#internal/mana.js';
import { type ManaTemplate } from '#mana';

export default class ManaAssembler {
  private assembly?: ManaAssembly;
  private readonly template: ManaTemplate;
  private readonly tokens: ManaToken[];

  constructor(template: ManaTemplate, tokens: ManaToken[]) {
    this.template = template;
    this.tokens = tokens;
  }

  assemble(): ManaAssembly {
    return this.assembly ??= this.generate();
  }

  private convert(token: ManaToken, indent: number = 0): ManaAssemblyBlock | null {
    switch (token.type) {
      case 'APPEND':
        return this.convertAppend(token, indent);
      case 'BLOCK':
        return this.convertBlock(token, indent);
      case 'EXPRESSION':
        return this.convertExpression(token, indent);
      case 'EXTEND':
        return this.convertExtend(token, indent);
      case 'INCLUDE':
        return this.convertInclude(token, indent);
      case 'PARENT':
        return this.convertParent(token, indent);
      case 'PHRASE':
        return this.convertPhrase(token, indent);
      case 'PREPEND':
        return this.convertPrepend(token, indent);
      case 'SCRIPT':
        return this.convertScript(token, indent);
      case 'SECTION':
        return this.convertSection(token, indent);
      case 'STACK':
        return this.convertStack(token, indent);
      case 'YIELD':
        return this.convertYield(token, indent);
      default:
        return this.convertOther(token, indent);
    }
  }

  private convertAppend(token: ManaAppendToken, indent: number): ManaAssemblyBlock | null {
    if (!token.value?.body?.length && token.value.params.length < 2)
      return null;

    const spaces = '  '.repeat(indent);
    const block: ManaAssemblyBlock = { code: spaces };
    let code = `($subinserts_${this.template.hash}[`;

    block.maps = [];

    {
      const offset = block.code.length + code.length;

      block.maps.push([offset, offset + token.value.params[0].length - 1, token.maps.params[0], true]);
    }

    code += `${token.value.params[0]}] ??= { appends: [], prepends: [] }).appends.push(`;

    if (token.value.body?.length) {
      code += '...(() => {';

      const assembly = this.generate(token.value.body, indent + 1, { mode: 'virtual' });

      code += assembly.code ? '\n' : ' ';

      if (assembly.maps) {
        const offset = block.code.length + code.length;

        for (const map of assembly.maps)
          (block.maps ??= []).push([offset + map.target.start.index, offset + map.target.end.index, map.template, map.precise || undefined]);
      }

      code += `${assembly.code}
${spaces}})());`;
    } else {
      code += `$helpers_${this.template.hash}.stringify(`;

      const offset = block.code.length + code.length;

      block.maps.push([offset, offset + token.value.params[1].length - 1, token.maps.params[1], true]);

      code += `${token.value.params[1]}));`;
    }

    block.maps.push([block.code.length, block.code.length + code.length - 1, token.maps.overall]);
    block.code += code;

    return block;
  }

  private convertBlock(token: ManaBlockToken, indent: number): ManaAssemblyBlock | null {
    if (!token.value.body.length && !token.tether?.length)
      return null;

    const spaces = '  '.repeat(indent);
    const block: ManaAssemblyBlock = { code: spaces };
    let code = '';

    // Assemble head
    {
      block.maps = [];

      for (let index = 0; index < token.value.head.length; index++) {
        const [placeholder, value] = token.value.head[index];
        const start = ' '.repeat(Math.min(1, index)) + (placeholder == 'p' ? '(' : '');
        const end = ({
          c: '',
          h: '',
          l: ' :',
          p: ')',
          t: '',
        } as const)[placeholder];
        const offset = block.code.length + code.length + start.length;

        if (placeholder == 'l' && token.maps.label)
          block.maps.push([offset, offset + value.length - 1, token.maps.label, true]);
        else if (placeholder == 'p' && token.maps.params)
          block.maps.push([offset, offset + value.length - 1, token.maps.params, true]);

        code += start + value + end;
      }

      if (code) {
        block.maps.push([block.code.length, block.code.length + code.length - 1, token.maps.overall]);
        block.code += code;
      }
    }

    let oneliner = false;

    // Assemble body
    {
      const assembly = this.generate(token.value.body, indent + 1, { mode: 'headless' });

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
          const tether = this.convert(token.tether[index], indent);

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
        const [placeholder, value] = token.value.tail[index];
        const start = ({
          c: ' ',
          h: ' ',
          l: ' :',
          p: '(',
          t: ' ',
        } as const)[placeholder];
        const end = placeholder == 'p' ? ')' : '';
        const offset = block.code.length + code.length + start.length;

        if (placeholder == 'l' && token.maps.label)
          block.maps.push([offset, offset + value.length - 1, token.maps.label, true]);
        else if (placeholder == 'p' && token.maps.params)
          block.maps.push([offset, offset + value.length - 1, token.maps.params, true]);

        code += start + value + end;
      }

      if (code) {
        code += ';';

        block.maps.push([block.code.length + 1, block.code.length + code.length - 1, token.maps.overall]);
        block.code += code;
      }
    }

    return block;
  }

  private convertExpression(token: ManaExpressionToken, indent: number): ManaAssemblyBlock | null {
    if (token.mute)
      return null;

    const spaces = '  '.repeat(indent);
    const block = { code: spaces } as ManaAssemblyBlock;
    let code = `$echo(`;

    block.maps = [[block.code.length + code.length, block.code.length + code.length + token.value.length, token.maps.body, true]];

    code += `${token.value}${token.safe ? ', true' : ''});`;

    block.maps?.push([block.code.length, block.code.length + code.length - 1, token.maps.overall]);
    block.code += code;

    return block;
  }

  private convertExtend(token: ManaExtendToken, indent: number): ManaAssemblyBlock {
    const spaces = '  '.repeat(indent);
    const block = { code: spaces } as ManaAssemblyBlock;
    let code = '';

    block.maps = [];

    code += `$extension_${this.template.hash} ??= [`;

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

  private convertInclude(token: ManaIncludeToken, indent: number): ManaAssemblyBlock {
    const spaces = '  '.repeat(indent);
    const block = { code: spaces } as ManaAssemblyBlock;
    let code = '';

    block.maps = [];

    code += `$echo($template_${this.template.hash}.include(`;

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

  private convertOther(token: ManaToken, indent: number): ManaAssemblyBlock | null {
    if (!token.value)
      return null;

    return { code: `${'  '.repeat(indent)}$echo(${JSON.stringify(token.value)});` };
  }

  private convertParent(token: ManaParentToken, indent: number): ManaAssemblyBlock {
    const spaces = '  '.repeat(indent);
    const block = { code: spaces } as ManaAssemblyBlock;
    let code = `$buffer_${this.template.hash}.push({ __kind__: 'parent' });`;

    block.maps = [[block.code.length, block.code.length + code.length - 1, token.maps.overall]];
    block.code += code;

    return block;
  }

  private convertPhrase(token: ManaPhraseToken, indent: number): ManaAssemblyBlock {
    const spaces = '  '.repeat(indent);
    const block = { code: spaces } as ManaAssemblyBlock;
    let code = '';

    block.maps = [];

    for (let index = 0; index < token.value.length; index++) {
      const [placeholder, value] = token.value[index];
      const padding = Math.min(1, index);
      const offset = block.code.length + code.length + padding;

      if (placeholder == 'p' && token.maps.params)
        block.maps.push([offset, offset + value.length - 1, token.maps.params, true]);

      code += ' '.repeat(padding) + value;
    }

    code += ';';

    block.maps.push([block.code.length, block.code.length + code.length - 1, token.maps.overall]);
    block.code += code;

    return block;
  }

  private convertPrepend(token: ManaPrependToken, indent: number): ManaAssemblyBlock | null {
    if (!token.value.body?.length && token.value.params.length < 2)
      return null;

    const spaces = '  '.repeat(indent);
    const block = { code: spaces } as ManaAssemblyBlock;
    let code = `($subinserts_${this.template.hash}[`;

    block.maps = [];

    {
      const offset = block.code.length + code.length;

      block.maps.push([offset, offset + token.value.params[0].length - 1, token.maps.params[0], true]);
    }

    code += `${token.value.params[0]}] ??= { appends: [], prepends: [] }).prepends.unshift(`;

    if (token.value.body?.length) {
      code += '...(() => {';

      const assembly = this.generate(token.value.body, indent + 1, { mode: 'virtual' });

      code += assembly.code ? '\n' : ' ';

      if (assembly.maps) {
        const offset = block.code.length + code.length;

        for (const map of assembly.maps)
          (block.maps ??= []).push([offset + map.target.start.index, offset + map.target.end.index, map.template, map.precise || undefined]);
      }

      code += `${assembly.code}
${spaces}})());`;
    } else {
      code += `$helpers_${this.template.hash}.stringify(`;

      const offset = block.code.length + code.length;

      block.maps.push([offset, offset + token.value.params[1].length - 1, token.maps.params[1], true]);

      code += `${token.value.params[1]}));`;
    }

    block.maps.push([block.code.length, block.code.length + code.length - 1, token.maps.overall]);
    block.code += code;

    return block;
  }

  private convertScript(token: ManaScriptToken, indent: number): ManaAssemblyBlock | null {
    if (!token.value)
      return null;

    const spaces = '  '.repeat(indent);
    const block = { code: spaces } as ManaAssemblyBlock;
    let code = token.value;

    block.maps = [
      [block.code.length, block.code.length + code.length - 1, token.maps.body, true],
      [block.code.length, block.code.length + code.length - 1, token.maps.overall],
    ];
    block.code += code;

    return block;
  }

  private convertSection(token: ManaSectionToken, indent: number): ManaAssemblyBlock {
    const spaces = '  '.repeat(indent);
    const block = { code: spaces } as ManaAssemblyBlock;
    let code = `$subsections_${this.template.hash}[`;

    block.maps = [];

    {
      const offset = block.code.length + code.length;

      block.maps.push([offset, offset + token.value.params[0].length - 1, token.maps.params[0], true]);
    }

    code += `${token.value.params[0]}] = `;

    if (token.value.body) {
      const assembly = this.generate(token.value.body, indent + 1, { mode: 'virtual' });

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
      code += `[$helpers_${this.template.hash}.stringify(`;

      const offset = block.code.length + code.length;

      block.maps.push([offset, offset + token.value.params[1].length - 1, token.maps.params[1], true]);

      code += `${token.value.params[1]})];`;
    }

    block.maps.push([block.code.length, block.code.length + code.length - 1, token.maps.overall]);
    block.code += code;

    return block;
  }

  private convertStack(token: ManaStackToken, indent: number): ManaAssemblyBlock {
    const spaces = '  '.repeat(indent);
    const block = { code: spaces } as ManaAssemblyBlock;
    let code = '';

    block.maps = [];

    code += `$buffer_${this.template.hash}.push({ __kind__: 'stack', args: [`;

    const offset = block.code.length + code.length;

    block.maps.push([offset, offset + token.value.length - 1, token.maps.params, true]);

    code += `${token.value}] });`;

    block.maps.push([block.code.length, block.code.length + code.length - 1, token.maps.overall]);
    block.code += code;

    return block;
  }

  private convertYield(token: ManaYieldToken, indent: number): ManaAssemblyBlock {
    const spaces = '  '.repeat(indent);
    const block = { code: spaces } as ManaAssemblyBlock;
    let code = '';

    block.maps = [];

    code += `$buffer_${this.template.hash}.push({ __kind__: 'yield', args: [`;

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

  private generate(tokens: ManaToken[] = this.tokens, indent: number = 0, options: ManaAssemblerGenerateOptions = {}): ManaAssembly {
    let { mode = 'actual' } = options;

    const spaces = '  '.repeat(indent);

    const assembly = { code: '' } as ManaAssembly;

    if (mode != 'headless')
      assembly.code += `${spaces}let $buffer_${this.template.hash} = [];`;

    if (mode == 'actual') {
      assembly.code += `${assembly.code ? '\n' : ''}${spaces}let $extension_${this.template.hash};

${spaces}function $converge_${this.template.hash} (section = [], parent = '') {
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

${spaces}function $yield_${this.template.hash} (name, fallback = '') {
${spaces}  if (!Object.hasOwn($sections_${this.template.hash}, name))
${spaces}    return $helpers_${this.template.hash}.stringify(fallback);

${spaces}  return $sections_${this.template.hash}[name].reduce(
${spaces}    (carry, section) => $converge_${this.template.hash}(section, carry),
${spaces}    $converge_${this.template.hash}($subsections_${this.template.hash}[name]),
${spaces}  );
${spaces}}

${spaces}function $stack_${this.template.hash} (name) {
${spaces}  if(!Object.hasOwn($inserts_${this.template.hash}, name) && !Object.hasOwn($subinserts_${this.template.hash}, name))
${spaces}    return '';

${spaces}  return [
${spaces}    $inserts_${this.template.hash}[name]?.prepends?.flat()?.join('\\n'),
${spaces}    $subinserts_${this.template.hash}[name]?.prepends?.join('\\n'),
${spaces}    $subinserts_${this.template.hash}[name]?.appends?.join('\\n'),
${spaces}    $inserts_${this.template.hash}[name]?.appends?.flat()?.join('\\n'),
${spaces}  ].filter(Boolean).join('\\n');
${spaces}}`;
    }

    if (mode != 'headless') {
      assembly.code += `${assembly.code ? '\n\n' : ''}${spaces}function $echo (value, safe = false) {
${spaces}  let chain = [
${spaces}    'stringify',
${spaces}    ...(safe ? ['encodeHtmlEntities'] : []),
${spaces}  ];

${spaces}  $buffer_${this.template.hash}.push(chain.reduce((carry, item) => $helpers_${this.template.hash}[item](carry), value));
${spaces}}`;
    }

    let island = true;

    for (let index = 0; index < tokens.length; index++) {
      const token = tokens[index];
      const block = this.convert(token, indent);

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
      assembly.code += `${assembly.code ? '\n\n' : ''}${spaces}if ($extension_${this.template.hash}) {
${spaces}  const options = { sections: {}, inserts: {} };

${spaces}  for (const name in $sections_${this.template.hash})
${spaces}    options.sections[name] = [...$sections_${this.template.hash}[name]];

${spaces}  for (const name in $subsections_${this.template.hash})
${spaces}    (options.sections[name] ??= []).unshift($subsections_${this.template.hash}[name]);

${spaces}  for (const name in $inserts_${this.template.hash}) {
${spaces}    options.inserts[name] = {
${spaces}      appends: [...$inserts_${this.template.hash}[name].appends],
${spaces}      prepends: [...$inserts_${this.template.hash}[name].prepends],
${spaces}    };
${spaces}  }

${spaces}  for (const name in $subinserts_${this.template.hash}) {
${spaces}    options.inserts[name] ??= { appends: [], prepends: [] };
${spaces}    options.inserts[name].appends.push(...$subinserts_${this.template.hash}[name].appends);
${spaces}    options.inserts[name].prepends.unshift(...$subinserts_${this.template.hash}[name].prepends);
${spaces}  }

${spaces}  $buffer_${this.template.hash} = [
${spaces}    $template_${this.template.hash}.extend($extension_${this.template.hash}[0], {
${spaces}      ...$extension_${this.template.hash}[1],
${spaces}      ...options,
${spaces}    }),
${spaces}  ];
${spaces}}

${spaces}let $output_${this.template.hash} = '';

${spaces}for (const segment of $buffer_${this.template.hash}) {
${spaces}  if (typeof segment == 'object' && segment) {
${spaces}    if (segment.__kind__ == 'yield')
${spaces}      $output_${this.template.hash} += $yield_${this.template.hash}(...segment.args);
${spaces}    else if (segment.__kind__ == 'stack')
${spaces}      $output_${this.template.hash} += $stack_${this.template.hash}(...segment.args);
${spaces}  } else
${spaces}    $output_${this.template.hash} += segment;
${spaces}}`;
    }

    if (mode != 'headless')
      assembly.code += `${assembly.code ? '\n\n' : ''}${spaces}${mode == 'actual' ? '$output_' : 'return $buffer_'}${this.template.hash};`;

    return assembly;
  }
}
