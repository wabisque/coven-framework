# @coven-js/console

Coven's command line, as Laravel's artisan: commands whose signatures TypeScript reads, so their arguments and
options are typed, and the kernel an app's `coven.ts` hands the command line to. Apps install
[`@coven-js/coven`](../coven/README.md), which includes this package.

```ts
import { Command } from "@coven-js/coven";

export default class Greet extends Command.signature("greet {name} {--Y|yell}") {
  override readonly description = "Greet someone";

  handle() {
    const text = `Hello, ${this.argument("name")}`;   // a string
    this.info(this.option("yell") ? text.toUpperCase() : text);   // the option a boolean
  }
}
```

See [`@coven-js/coven`](../coven/README.md#the-command-line) for the rest.

The kernel has one command of its own: `key:generate`, which writes a new app key to `.env`'s APP_KEY.
