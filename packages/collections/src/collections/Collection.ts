import type { CollectionOperator, ItemValue } from "#collections";
import { compare, compared, numbersOf, read, readAll, sameValue } from "#internal/collections";

// A list of items with Laravel's collection methods (H10): what a model query's get() gives back. It's an
// Array, so map(), filter(), for…of, spreading and JSON work as on any (map(), filter() and slice() giving
// collections back); pluck(), keyBy(), groupBy(), sum(), where(), sortBy() and the rest read items by a key of
// theirs, typed, or a function. None of them change the collection but each().
export default class Collection<TItem> extends Array<TItem> {
  // A collection of the items.
  static make<TItem>(items: Iterable<TItem> = []): Collection<TItem> {
    const collection = new Collection<TItem>();

    for(const item of items)
      collection.push(item);

    return collection;
  }

  // The items, as a plain array.
  all(): TItem[] {
    return [...this];
  }

  // The first item (that passes the test), or null.
  first(test?: (item: TItem, index: number) => unknown): TItem | null {
    const index = test ? this.findIndex(test) : 0;

    return index >= 0 && index < this.length ? this[index] ?? null : null;
  }

  // The last item (that passes the test), or null.
  last(test?: (item: TItem, index: number) => unknown): TItem | null {
    const index = test ? this.findLastIndex(test) : this.length - 1;

    return index >= 0 ? this[index] ?? null : null;
  }

  isEmpty(): boolean {
    return this.length == 0;
  }

  isNotEmpty(): boolean {
    return this.length > 0;
  }

  count(): number {
    return this.length;
  }

  override map<TResult>(callback: (item: TItem, index: number, items: TItem[]) => TResult, thisArg?: unknown): Collection<TResult> {
    return Collection.make([...this].map(callback, thisArg));
  }

  override filter<TKept extends TItem>(test: (item: TItem, index: number, items: TItem[]) => item is TKept, thisArg?: unknown): Collection<TKept>;
  override filter(test: (item: TItem, index: number, items: TItem[]) => unknown, thisArg?: unknown): Collection<TItem>;
  override filter(test: (item: TItem, index: number, items: TItem[]) => unknown, thisArg?: unknown): Collection<TItem> {
    return Collection.make([...this].filter(test, thisArg));
  }

  override slice(start?: number, end?: number): Collection<TItem> {
    return Collection.make([...this].slice(start, end));
  }

  // Each item's value of a key: `invoices.pluck("number")`.
  pluck<TKey extends keyof TItem>(key: TKey): Collection<TItem[TKey]> {
    return this.map((item) => item[key]);
  }

  // The items by a value of theirs, the last of a value kept: `contacts.keyBy("id").get(4)`.
  keyBy<TKey extends keyof TItem>(key: TKey): Map<TItem[TKey], TItem>;
  keyBy<TValue>(by: (item: TItem) => TValue): Map<TValue, TItem>;
  keyBy(by: PropertyKey | ((item: TItem) => unknown)): Map<unknown, TItem> {
    return new Map([...this].map((item) => [read(item, by), item]));
  }

  // The items in groups by a value of theirs, in the order each value first appears.
  groupBy<TKey extends keyof TItem>(key: TKey): Map<TItem[TKey], Collection<TItem>>;
  groupBy<TValue>(by: (item: TItem) => TValue): Map<TValue, Collection<TItem>>;
  groupBy(by: PropertyKey | ((item: TItem) => unknown)): Map<unknown, Collection<TItem>> {
    const groups = new Map<unknown, Collection<TItem>>();

    for(const item of this) {
      const value = read(item, by);
      const group = groups.get(value) ?? new Collection<TItem>();

      group.push(item);
      groups.set(value, group);
    }

    return groups;
  }

  // The total of a value of each item's (or of the items, numbers themselves), text that's a number counted.
  sum(by?: ItemValue<TItem, number | string | null>): number {
    return numbersOf(readAll(this, by)).reduce((total, value) => total + value, 0);
  }

  // Their average, or null when there's nothing to average.
  avg(by?: ItemValue<TItem, number | string | null>): number | null {
    const numbers = numbersOf(readAll(this, by));

    return numbers.length ? numbers.reduce((total, value) => total + value, 0) / numbers.length : null;
  }

  min(by?: ItemValue<TItem, number | string | null>): number | null {
    const numbers = numbersOf(readAll(this, by));

    return numbers.length ? Math.min(...numbers) : null;
  }

  max(by?: ItemValue<TItem, number | string | null>): number | null {
    const numbers = numbersOf(readAll(this, by));

    return numbers.length ? Math.max(...numbers) : null;
  }

  // The items whose key's value is this, or compares so: `where("status", "sent")`, `where("total", ">", 0)`.
  where<TKey extends keyof TItem>(key: TKey, value: TItem[TKey]): Collection<TItem>;
  where<TKey extends keyof TItem>(key: TKey, operator: CollectionOperator, value: TItem[TKey]): Collection<TItem>;
  where(key: keyof TItem, ...args: [unknown] | [CollectionOperator, unknown]): Collection<TItem> {
    const operator: CollectionOperator = args.length == 1 ? "=" : args[0];
    const value = args.length == 1 ? args[0] : args[1];

    return this.filter((item) => compared(item[key], operator, value));
  }

  // The first item whose key's value is this, or null.
  firstWhere<TKey extends keyof TItem>(key: TKey, value: TItem[TKey]): TItem | null {
    return this.first((item) => sameValue(item[key], value));
  }

  whereIn<TKey extends keyof TItem>(key: TKey, values: readonly TItem[TKey][]): Collection<TItem> {
    return this.filter((item) => values.some((value) => sameValue(item[key], value)));
  }

  whereNotIn<TKey extends keyof TItem>(key: TKey, values: readonly TItem[TKey][]): Collection<TItem> {
    return this.filter((item) => !values.some((value) => sameValue(item[key], value)));
  }

  // Sorted by a value of each item's, smallest first (null first), as a new collection.
  sortBy(by: keyof TItem | ((item: TItem) => unknown)): Collection<TItem> {
    return Collection.make([...this].sort((a, b) => compare(read(a, by), read(b, by))));
  }

  sortByDesc(by: keyof TItem | ((item: TItem) => unknown)): Collection<TItem> {
    return Collection.make([...this].sort((a, b) => compare(read(b, by), read(a, by))));
  }

  // Each item once — by a value of its, the first of each kept — or each value once, for items themselves.
  unique(by?: keyof TItem | ((item: TItem) => unknown)): Collection<TItem> {
    const seen = new Set<unknown>();

    return this.filter((item) => {
      const value = by === undefined ? item : read(item, by);

      if(seen.has(value))
        return false;

      seen.add(value);

      return true;
    });
  }

  // The items in collections of `size`, the last maybe smaller.
  chunk(size: number): Collection<Collection<TItem>> {
    if(!Number.isInteger(size) || size < 1)
      throw new RangeError(`A chunk's size is a whole number from 1; it was ${size}.`);

    const chunks = new Collection<Collection<TItem>>();

    for(let start = 0; start < this.length; start += size)
      chunks.push(this.slice(start, start + size));

    return chunks;
  }

  // Whether an item passes the test, or is the value.
  contains(test: TItem | ((item: TItem) => unknown)): boolean {
    return typeof test == "function" ? this.some((item) => Reflect.apply(test, undefined, [item])) : this.some((item) => sameValue(item, test));
  }

  // Those that pass the test, and those that don't.
  partition(test: (item: TItem) => unknown): [Collection<TItem>, Collection<TItem>] {
    return [this.filter(test), this.filter((item) => !test(item))];
  }

  // Calls the callback with each item until it gives back false, giving the collection back.
  each(callback: (item: TItem, index: number) => unknown): this {
    for(let index = 0; index < this.length; index++) {
      const item = this[index];

      if(item !== undefined && callback(item, index) === false)
        break;
    }

    return this;
  }
}
