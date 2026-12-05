import Command from "#console/Command";
import { generated, resourceStub, writeNewFile } from "#internal/generators";

// `make:resource` (H50), as Laravel's: a new API resource in `app/Http/Resources/`.
export default class MakeResourceCommand extends Command.signature(`make:resource
  {name : The resource's class, as StudentResource}`) {
  override readonly description = "Make a new API resource";

  async handle() {
    const { relative, className } = generated("resource", "app/Http/Resources", this.argument("name"));

    await writeNewFile(this.app.basePath, relative, resourceStub(className));
    this.info(`Made ${relative}.`);

    return 0;
  }
}
