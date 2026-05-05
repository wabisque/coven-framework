import { readFileSync } from 'node:fs';
import { type Application } from '#core';
import { EnvironmentParser } from '#env';

export default class Environment {
  private readonly app: Application;
  private readonly cache: Record<string, boolean | number | string | null>;
  private loaded: boolean;

  get all(): Record<string, boolean | number | string | null> {
    return this.gather(...Object.keys(process.env));
  }

  constructor(app: Application) {
    this.app = app;

    this.cache = {};
    this.loaded = false;
  }

  except(...keys: string[]): Record<string, boolean | number | string | null> {
    if (!keys.length)
      throw new TypeError('except() requires at least one key.');

    return this.gather(...Object.keys(process.env).filter((key) => !keys.includes(key)));
  }

  get(key: string, fallback: boolean | number | string | null = null): boolean | number | string | null {
    if (this.cache[key] === undefined)
      this.cache[key] = this.convert(process.env[key]);

    return this.cache[key] ?? fallback;
  }

  has(key: string): boolean {
    return process.env[key] !== undefined || this.cache[key] !== undefined;
  }

  load(): void {
    if (this.loaded)
      throw new Error('Environment has already been loaded. load() can only be called once.');

    const source = readFileSync(new URL(this.app.envPath), 'utf8');
    const record = new EnvironmentParser(source).parse();

    for (const key in record)
      process.env[key] = record[key];

    this.loaded = true;
  }

  only(...keys: string[]): Record<string, boolean | number | string | null> {
    if (!keys.length)
      throw new TypeError('only() requires at least one key.');

    return this.gather(...keys);
  }

  private convert(value?: string | null): boolean | number | string | null {
    if (value == null)
      return null;

    switch (true) {
      case /^true|\(true\)$/i.test(value):
        return true;
      case /^false|\(false\)$/i.test(value):
        return false;
      case /^empty|\(empty\)$/i.test(value):
        return '';
      case /^null|\(null\)$/i.test(value):
        return null;
      case /^[-+]?(\d+\.?\d*|\d*\.\d+)(e[+-]?\d+)?$/i.test(value):
        return Number(value);
      default:
        return value;
    }
  }

  private gather(...keys: string[]): Record<string, boolean | number | string | null> {
    const result: Record<string, boolean | number | string | null> = {};

    for (const key of keys)
      result[key] = this.get(key);

    return result;
  }
}
