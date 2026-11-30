# @coven-js/hashing

Hashing passwords, as Laravel's `Hash`: scrypt, Node's own, salted, its cost kept in each hash. Apps install
[`@coven-js/coven`](../coven/README.md), which includes this package.

```ts
import { Hash } from "@coven-js/coven";

const hash = await Hash.make("password");      // $scrypt$ln=17,r=8,p=1$…$…
await Hash.check("password", hash);            // true
Hash.needsRehash(hash);                        // after Hash.configure({ cost }) changes the cost
```
