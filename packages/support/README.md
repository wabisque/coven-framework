# @coven-js/support

Helpers for Coven applications, as Laravel's `Str` is for ids. Apps install [`@coven-js/coven`](../coven/README.md), which includes this package.

```ts
Str.uuid();          // "5d3c2d9e-1f5b-4f8e-9a53-2f2f0d0b7a11": random (version 4)
Str.orderedUuid();   // "019…": version 7, sorts by when it was made — a table's key that doesn't scatter its index
Str.ulid();          // "01KBXH3F0Y6C8A5G2Q4V7N9RMT": 26 characters, sorts as text by when it was made
Str.isUuid(value); Str.isUlid(value);
```

- Ordered UUIDs and ULIDs made in one millisecond still come out in the order they were made; a clock that goes back doesn't take them back.
- A model takes one for its key: `Model.table("orders", { keyType: "uuid" })` (or `"ulid"`), made when it's created.

See [UUIDs and ULIDs](../coven/README.md#uuids-and-ulids) for more.
- `Threads.run(task, input, { timeout, memory })` runs a module's default function on a worker thread, so seconds of work don't block requests; `Threads.limit()` is how many at once. See [Work on threads](../coven/README.md#work-on-threads).
