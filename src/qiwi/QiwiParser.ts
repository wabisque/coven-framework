import { isIndex, nextIndex } from '#internal/qiwi.js';
import { QiwiTokenizer } from '#qiwi';

export default class QiwiParser {
  private result?: Record<string, string>;
  private readonly tokenizer: QiwiTokenizer;

  constructor(query: string) {
    this.tokenizer = new QiwiTokenizer(query);
  }

  parse(): Record<string, string> {
    if (!this.result) {
      this.result = {};

      const tokens = this.tokenizer.tokenize();

      for (const token of tokens) {
        let scope: Record<string, any> = this.result;

        if (token.key.length > 1) {
          for (let index = 0; index < token.key.length; index++) {
            let split = token.key[index];
            const indexedNext = !token.key[index + 1] || isIndex(token.key[index + 1]);

            if (split in scope) {
              if (typeof scope[split] == 'object' && scope[split]) {
                if (Array.isArray(scope[split]) && !indexedNext)
                  scope[split] = { ...scope[split] };

                scope = scope[split];
              } else
                scope = scope[split] = indexedNext ? [scope[split]] : { 0: scope[split] };
            } else {
              split ||= nextIndex(scope);
              scope = scope[split] = indexedNext ? [] : {};
            }
          }
        }

        const key = token.key.at(-1) || nextIndex(scope);

        if (key in scope) {
          if (typeof scope[key] == 'object' && scope[key])
            scope[key][nextIndex(scope[key])] = token.value;
          else
            scope[key] = [scope[key], token.value];
        } else
          scope[key] = token.value;
      }
    }

    return this.result;
  }
}
