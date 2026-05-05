import type { ErrorTraceEntry } from '#~';
import { type ManaTemplate } from '#mana';
import { generateTrace } from '#util';

export default class ManaSyntaxError extends SyntaxError {
  get name(): string {
    return this.constructor.name;
  }

  constructor(template: ManaTemplate, index: number, span: number, message: string = 'Whoops! There was a syntax error.', options?: ErrorOptions) {
    super(message, options);

    Error.captureStackTrace(this, new.target);

    const position = template.position(index);
    const trace = generateTrace(this);
    let stack = '';
    let labelled = false;

    const previewIndex = trace.findIndex(entry => entry.preview);
    const insert = {
      function: '<module>',
      file: template.path,
      line: position.line,
      column: position.column,
      anonymous: true,
      preview: true,
      source: {
        index: -1,
        lines: [
          `${template.path}:${position.line}`,
          template.line(position.line),
          `${' '.repeat(position.column - 1)}${'^'.repeat(span)}`,
        ],
      },
      span,
    } as ErrorTraceEntry;

    trace.splice(Math.max(previewIndex, 0), previewIndex >= 0 ? 1 : 0, insert);

    for (let index = 0; index < trace.length; index++) {
      const entry = trace[index];

      stack += '\n'.repeat(Math.min(index, 1));

      if (!labelled && !entry.preview) {
        stack += `${this.name}: ${this.message}\n`;
        labelled = true;
      }

      stack += entry.source.lines.join('\n');
      stack += entry.preview ? '\n' : '';
    }

    this.stack = stack;
  }
}
