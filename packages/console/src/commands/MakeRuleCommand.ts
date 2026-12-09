import Command from "#console/Command";
import { generated, ruleStub, writeNewFile } from "#internal/generators";

// `make:rule` (H68), as Laravel's: a new validation rule in `app/Rules/`.
export default class MakeRuleCommand extends Command.signature(`make:rule
  {name : The rule's class, as ValidStudentNumber}`) {
  override readonly description = "Make a new validation rule";

  async handle() {
    const { relative, className } = generated("rule", "app/Rules", this.argument("name"));

    await writeNewFile(this.app.basePath, relative, ruleStub(className));
    this.info(`Made ${relative}.`);
    this.comment(`Use it in a field's rules: ["required", new ${className}()].`);

    return 0;
  }
}
