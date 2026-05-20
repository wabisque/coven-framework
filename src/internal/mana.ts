import { createHash } from 'node:crypto';
import { toLines } from '@ighx/util';
import type { ManaPosition } from '#!';

export function getLine(source: string, number: number): string {
  const lines = toLines(source);

  if (number < 1 || number > lines.length)
    throw new RangeError(`Line number ${number} is out of range. Source has ${lines.length} lines.`);

  return lines[(number | 0) - 1];
}

export function generateHash(source: string): string {
  return createHash('sha256').update(source).digest('hex');
}

export function getPosition(source: string, index: number): ManaPosition {
  if (index < 0 || index >= (source.length || 1))
    throw new RangeError(`Index ${index} is out of range. Source has ${source.length} characters.`);

  const lines = toLines(source.slice(0, index |= 0));

  return {
    index,
    line: lines.length,
    column: lines.at(-1)!.length + 1,
  };
}

export function splitCode(code: string, separator: string = ','): string[] {
  const BRACE_ENDS = {
    ')': '(',
    ']': '[',
    '}': '{',
  } as const;
  const result = [] as string[];
  let braces = '';
  let escape = false;
  let interpolation = false;
  let split = '';

  for (const char of code) {
    if (escape) {
      split += char;
      escape = false;

      continue;
    }

    if (interpolation) {
      split += char;
      braces += char == '{' ? char : '';
      escape = char == '\\';
      interpolation = false;

      continue;
    }

    if (!braces && char == separator[0]) {
      result.push(split.trim());
      split = '';

      continue;
    }

    const brace = braces.at(-1) as string;
    const general = /[([{]/.test(brace);

    split += char;

    if (general) {
      if (/[([{'"`]/.test(char))
        braces += char;
      else if (BRACE_ENDS[char as keyof typeof BRACE_ENDS] == brace)
        braces = braces.slice(0, -1);

      continue;
    }

    switch (char) {
      case '\'':
      case '"':
      case '`':
        braces = char == brace ? braces.slice(0, -1) : braces;

        continue;
      case '\\':
        escape = true;

        continue;
      case '$':
        interpolation = brace == '`';

        continue;
    }
  }

  split = split.trim();

  if (split)
    result.push(split);

  return result;
}

export function stringify(value: any): string {
  if (value == null)
    return '';

  if (value instanceof Buffer)
    return value.toString();

  if (typeof value != 'string') {
    try {
      return JSON.stringify(value);
    } catch {
      return value?.toString() ?? String(value);
    }
  }

  return value;
}
