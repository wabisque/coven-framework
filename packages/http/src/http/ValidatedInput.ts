// What a form request validated, as Laravel's `safe()` gives it (H50): the input that passed the rules and no more — `request.safe().only("name", "email")`,
// `.except("password")`, `.merge({ role: "teacher" })` — each typed by the rules, so a field it doesn't have is an error before it's a bug.
export default class ValidatedInput<TData extends object> {
  private readonly data: TData;

  constructor(data: TData) {
    this.data = data;
  }

  // All of it.
  all(): TData {
    return this.data;
  }

  // A field of it.
  get<TKey extends keyof TData>(key: TKey): TData[TKey] {
    return this.data[key];
  }

  // Whether it has a field (one whose value is undefined isn't there).
  has(key: keyof TData): boolean {
    return this.data[key] !== undefined;
  }

  // Only these fields (those it doesn't have are left out).
  only<TKey extends keyof TData>(...keys: readonly TKey[]): Pick<TData, TKey>;
  only(...keys: readonly (keyof TData)[]): object {
    const picked: Partial<TData> = {};

    for(const key of keys)
      if(Object.hasOwn(this.data, key))
        picked[key] = this.data[key];

    return picked;
  }

  // All but these fields.
  except<TKey extends keyof TData>(...keys: readonly TKey[]): Omit<TData, TKey>;
  except(...keys: readonly (keyof TData)[]): object {
    const rest: Partial<TData> = { ...this.data };

    for(const key of keys)
      delete rest[key];

    return rest;
  }

  // More of it, or other values for fields it has: a new one, this one unchanged.
  merge<TExtra extends object>(extra: TExtra): ValidatedInput<Omit<TData, keyof TExtra> & TExtra>;
  merge(extra: object): ValidatedInput<object> {
    return new ValidatedInput({ ...this.data, ...extra });
  }

  toJSON(): TData {
    return this.data;
  }
}
