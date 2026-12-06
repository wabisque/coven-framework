// What TypeScript makes of the container's types (H1): make() typed by its key, without a cast, and what
// it won't take. Checked by `tsc -p packages/container/tests`, never run.
import { bindingKey, Container } from "@coven-js/container";

class Transport {
  send(to: string) {
    return to;
  }
}

abstract class Cache {
  abstract get(key: string): string | null;
}

interface AppConfig {
  name: string;
  debug: boolean;
}

const container = new Container();
const CONFIG = bindingKey<AppConfig>("config");

container.singleton(Transport, () => new Transport());
container.singleton(Cache, () => ({ get: () => null }));
container.instance(CONFIG, { name: "Ledger", debug: false });
container.scoped(bindingKey<number>("started"), () => Date.now());

export const sent: string = container.make(Transport).send("ama@mensah.test");
export const cached: string | null = container.make(Cache).get("rates");
export const debug: boolean = container.make(CONFIG).debug;

// @ts-expect-error A key's value must be what it's typed as.
container.instance(CONFIG, { name: "Ledger" });
// @ts-expect-error A factory must make what the class is.
container.bind(Transport, () => ({ post: () => 1 }));
// @ts-expect-error What's made is typed by its key.
export const wrong: number = container.make(CONFIG);
// @ts-expect-error Only a class or a key.
container.make("config");
