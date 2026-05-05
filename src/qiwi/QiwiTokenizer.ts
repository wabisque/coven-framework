import type { QiwiToken } from '#~';

export default class QiwiTokenizer {
  private readonly query;
  private tokens?: QiwiToken[];

  constructor(query: string) {
    this.query = query;
  }

  tokenize(): QiwiToken[] {
    if (!this.tokens) {
      this.tokens = [];

      const params = new URLSearchParams(this.query);

      for (const [name, value] of params.entries()) {
        let key = [name];

        if (/^[A-Za-z_$][A-Za-z\d_$]*(\[([A-Za-z_$][A-Za-z\d_$]*|0|[1-9]\d*)?\])+$/.test(name))
          key = name.slice(0, -1).split(/\]?\[/g);

        this.tokens.push({ source: `${name}=${value}`, key, value });
      }
    }

    return this.tokens;
  }
}
