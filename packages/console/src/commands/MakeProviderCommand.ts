import Command from "#console/Command";
import { generated, providerStub, writeNewFile } from "#internal/generators";

// `make:provider` (H68), as Laravel's: a new service provider in `app/Providers/`.
export default class MakeProviderCommand extends Command.signature(`make:provider
  {name : The provider's class, as BillingServiceProvider}`) {
  override readonly description = "Make a new service provider";

  async handle() {
    const { relative, className } = generated("provider", "app/Providers", this.argument("name"));

    await writeNewFile(this.app.basePath, relative, providerStub(className));
    this.info(`Made ${relative}.`);
    this.comment(`Register it: add ${className} to the providers in bootstrap/app.ts.`);

    return 0;
  }
}
