export { default as Collection } from "#collections/Collection";

// What a collection's methods take to read a value from each item: a key of its, or a function.
export type ItemValue<TItem, TValue> = { [TKey in keyof TItem]: TItem[TKey] extends TValue ? TKey : never }[keyof TItem] | ((item: TItem) => TValue);

// The operators where() compares with, as Laravel's collections do (`=` is ===).
export type CollectionOperator = "=" | "!=" | "<" | ">" | "<=" | ">=";
