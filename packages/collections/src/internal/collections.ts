import type { CollectionOperator } from "#collections";

// A value read from an item by a key of its or a function.
export function read<TItem>(item: TItem, by: PropertyKey | ((item: TItem) => unknown)): unknown {
  return typeof by == "function" ? by(item) : typeof item == "object" && item !== null ? Reflect.get(item, by) : undefined;
}

// Each item's value, read by a key of its or a function; the items themselves without one.
export function readAll<TItem>(items: readonly TItem[], by?: PropertyKey | ((item: TItem) => unknown)): unknown[] {
  return by === undefined ? [...items] : items.map((item) => read(item, by));
}

// Orders two values as Laravel's sortBy() does: null and undefined first, then numbers and dates by value, text
// by its characters.
export function compare(a: unknown, b: unknown): number {
  if(a === b)
    return 0;

  if(a === null || a === undefined)
    return -1;

  if(b === null || b === undefined)
    return 1;

  const left = a instanceof Date ? a.getTime() : a;
  const right = b instanceof Date ? b.getTime() : b;

  if(typeof left == "number" && typeof right == "number")
    return left - right;

  if(typeof left == "bigint" && typeof right == "bigint")
    return left < right ? -1 : left > right ? 1 : 0;

  const text = String(left);
  const other = String(right);

  return text < other ? -1 : text > other ? 1 : 0;
}

export function compared(value: unknown, operator: CollectionOperator, other: unknown) {
  switch(operator) {
    case "=": return sameValue(value, other);
    case "!=": return !sameValue(value, other);
    case "<": return compare(value, other) < 0;
    case ">": return compare(value, other) > 0;
    case "<=": return compare(value, other) <= 0;
    case ">=": return compare(value, other) >= 0;
  }
}

// Whether two values are the same: ===, or two dates of one time.
export function sameValue(a: unknown, b: unknown) {
  return a === b || a instanceof Date && b instanceof Date && a.getTime() == b.getTime();
}

// The numbers among values, for sum() and the like: numbers, and text that's a number.
export function numbersOf(values: readonly unknown[]): number[] {
  return values.flatMap((value) => {
    const number = typeof value == "number" ? value : typeof value == "string" && value.trim() !== "" ? Number(value) : NaN;

    return Number.isFinite(number) ? [number] : [];
  });
}
