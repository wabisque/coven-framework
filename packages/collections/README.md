# @coven-js/collections

Coven's `Collection`, as Laravel's: an `Array` with Laravel's methods, typed. The database gives models in one,
and an API resource's collection holds its resources in one. Apps install [`@coven-js/coven`](../coven/README.md),
which includes this package.

```ts
import { Collection } from "@coven-js/coven";

const invoices = Collection.make([{ id: 1, status: "sent", total: 1200 }, { id: 2, status: "draft", total: 800 }]);

invoices.where("status", "sent").sum("total");   // 1200
invoices.pluck("id");                             // Collection<number>
invoices.keyBy("id").get(2)?.total;               // 800
invoices.sortByDesc("total").first()?.id;         // 1
```

`map()`, `filter()` and `slice()` give a `Collection`, as the rest do; it's still an array, so `for…of`,
spreading and `JSON.stringify()` work as they do on one. See [`@coven-js/coven`](../coven/README.md#models) for the
rest.
