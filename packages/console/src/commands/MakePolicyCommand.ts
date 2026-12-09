import Command from "#console/Command";
import CommandError from "#console/CommandError";
import { fileExists, generated, imported, modelOfPolicy, policyStub, writeNewFile } from "#internal/generators";

// `make:policy` (H68), as Laravel's: a new policy in `app/Policies/` for a model — the one `--model` names, or the policy's own name without "Policy" (StudentPolicy is for Student).
export default class MakePolicyCommand extends Command.signature(`make:policy
  {name : The policy's class, as StudentPolicy}
  {--model= : The model it's for, as Student (the policy's name without Policy, if not said)}`) {
  override readonly description = "Make a new policy";

  async handle() {
    const name = this.argument("name");
    const given = this.option("model");
    const { relative, className } = generated("policy", "app/Policies", name);
    const named = typeof given == "string" && given ? given : modelOfPolicy(name);

    if(named === null)
      throw new CommandError("Say which model the policy is for: --model=Student, or name the policy for it, as StudentPolicy.");

    const model = imported("model", "app/Models", named);

    if(model.className == className)
      throw new CommandError(`A policy can't be named for its model's class, ${className}: StudentPolicy is for Student.`);

    await writeNewFile(this.app.basePath, relative, policyStub(className, model));
    this.info(`Made ${relative}, for ${model.className}.`);

    if(!await fileExists(this.app.basePath, `${model.specifier.slice(1)}.ts`))
      this.warn(`There's no ${model.specifier.slice(1)}.ts yet: make it (make:model ${model.className}), or the policy can't be loaded.`);

    this.comment(`Register it in a provider's boot(): Gate.policies(${className}), and name it in CovenAuth's policies.`);

    return 0;
  }
}
