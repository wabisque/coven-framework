export default class DataBag {
  private readonly values: Record<string, any>;

  get all(): Record<string, any> {
    return this.gather(...Object.keys(this.values));
  }

  constructor(values: Record<string, any> = {}) {
    this.values = values;
  }

  except(...keys: string[]): Record<string, any> {
    if (!keys.length)
      throw new TypeError('At least one key must be provided.');

    return this.gather(...Object.keys(this.values).filter(key => !keys.includes(key)));
  }

  get(key: string, fallback: any = null): any {
    return this.dig(key) ?? fallback;
  }

  has(key: string): boolean {
    return this.dig(key) !== undefined;
  }

  merge(values: Record<string, any>): void {
    for (const key in values)
      this.insert(key, values[key]);
  }

  only(...keys: string[]): Record<string, any> {
    if (!keys.length)
      throw new TypeError('At least one key must be provided.');

    return this.gather(...keys);
  }

  set(key: string, value: any): void {
    this.insert(key, value);
  }

  private dig(key: string, scope: Record<string, any> = this.values): any {
    if ((Object.prototype.isPrototypeOf(scope) || Object.getPrototypeOf(scope) == null) && Object.hasOwn(scope, key))
      return scope[key];

    if (key.includes('.')) {
      const [head, ...trail] = key.split('.');

      if (Object.hasOwn(scope, head) && (Object.prototype.isPrototypeOf(scope[head]) || Object.getPrototypeOf(scope[head]) == null))
        return this.dig(trail.join('.'), scope[head]);
    }
  }

  private gather(...keys: string[]): Record<string, any> {
    const result = {};
    const values = Object.fromEntries(keys.map((key) => [key, this.dig(key)]));

    for (const key in values) {
      const value = values[key];

      if (value !== undefined)
        this.insert(key, values[key], result);
    }

    return result;
  }

  private insert(key: string, value: any, scope: Record<string, any> = this.values): void {
    const splits = key.split('.');
    const tail = splits.pop()!;

    for (let index = 0; index < splits.length; index++) {
      const split = splits[index];

      if (!(Object.hasOwn(scope, split) && ((Object.prototype.isPrototypeOf(scope[split]) && scope[split].constructor == Object) || Object.getPrototypeOf(scope[split]) == null || Array.isArray(scope[split]))))
        scope[split] = {};

      const keys = Object.keys(scope[split]).concat(splits[index + 1] ?? tail);
      const sequential = keys.every((key) => /^[1-9]\d*$/.test(key) && keys.some((otherKey) => key == '0' || Number(key) - Number(otherKey) == 1));

      if (Array.isArray(scope[split]) && !sequential)
        scope[split] = { ...scope[split] };
      else if (sequential) {
        scope[split] = keys
          .toSorted((key, otherKey) => Number(key) - Number(otherKey))
          .map((key) => scope[split][key]);
      }

      scope = scope[split];
    }

    scope[tail] = value;
  }
}
