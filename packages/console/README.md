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

The kernel has `key:generate`, which writes a new app key to `.env`'s APP_KEY, and the generators, so every app has them whichever packages it uses: `make:controller`, `make:request`, `make:resource`,
`make:command`, `make:middleware`, `make:policy`, `make:job`, `make:event`, `make:listener`, `make:mail`, `make:notification`, `make:rule` and `make:provider`. Each writes a class in its folder, never over a file
that's there, and says what is left to do. (`make:model`, `make:migration` and the `make:…-table` commands are in the package that knows their tables.)
