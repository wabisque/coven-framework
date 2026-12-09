import type { Container } from "@coven-js/container";
import type { AnyModel } from "@coven-js/database";
import { currentRequest } from "@coven-js/http/internal/http";
import type { AbilityArguments, AbilityCallback, AbilityOf, AuthorisationGateOptions, AuthUser, BeforeCallback, DefinedAbility, DefinedAbilityCallback, DefinedArguments, PolicyClass } from "#auth";
import Auth from "#auth/Auth";
import AuthorisationResponse from "#auth/AuthorisationResponse";
import type Policy from "#auth/Policy";

// The Gate (H25), as Laravel's Illuminate\Auth\Access\Gate: each model's policy, found by the model it's given,
// and asked whether the user may — the request's user, or the one forUser() names. One for each app, behind the
// Gate facade.
export default class AuthorisationGate {
  private readonly container: Container;
  private readonly registered: Map<unknown, PolicyClass>;
  private readonly user: () => Promise<AuthUser | null>;
  private readonly callbacks: BeforeCallback[];
  private readonly defined: Map<string, AbilityCallback>;

  constructor({ container, policies = new Map(), user = () => Auth.user(), before = [], abilities = new Map() }: AuthorisationGateOptions) {
    this.container = container;
    this.registered = policies;
    this.user = user;
    this.callbacks = before;
    this.defined = abilities;
  }

  // An ability on no model (H71), as Laravel's Gate::define(): `Gate.define("view-reports", (user) => user.role == "admin")`, given the user and what it's asked with (`Gate.allows("close-term", term)`),
  // answering true, false or an AuthorisationResponse (`AuthorisationResponse.deny("The term is closed.")`), awaited if it must be. Declared in CovenAuth's `abilities`, it's typed: a name that isn't there, or arguments
  // it doesn't take, are a type error. A name is defined once (as a model has one policy): twice is an error, not the second quietly winning. Asked of a model whose policy has a method of that name, the policy answers.
  define<TAbility extends DefinedAbility>(ability: TAbility, callback: DefinedAbilityCallback<TAbility>): this {
    if(typeof callback != "function")
      throw new TypeError(`The ability "${ability}" needs a function to decide it.`);

    if(this.defined.has(ability))
      throw new Error(`The ability "${ability}" is defined already: an ability is defined once.`);

    this.defined.set(ability, callback as AbilityCallback);

    return this;
  }

  // Whether an ability on no model is defined by this name.
  has(ability: string): boolean {
    return this.defined.has(ability);
  }

  // A callback asked before a policy is (H70), as Laravel's Gate::before(): `Gate.before((user) => user.role == "admin" ? true : null)` in a provider's boot() lets administrators do anything. Called with the user, the ability and
  // the model (and any arguments more) — in the order they were registered, the first to give an answer deciding, the ones after it not called. `true` allows, `false` denies, an AuthorisationResponse does too, in its words;
  // null or nothing leaves it to the next, and then the policy. It isn't called for a guest, and a model with no policy or an ability its policy hasn't is still an error, so an administrator's checks can't hide one.
  before(callback: BeforeCallback): this {
    this.callbacks.push(callback);

    return this;
  }

  // Registers policies, each for the model Policy.for() gave it; a model given two is an error.
  policies(...policies: PolicyClass[]): this {
    for(const policy of policies) {
      const already = this.registered.get(policy.model);

      if(already && already != policy)
        throw new Error(`${policy.model.name} has a policy already, ${already.name}: a model has one policy.`);

      this.registered.set(policy.model, policy);
    }

    return this;
  }

  // The policy class registered for a model, or for the nearest model it extends; null if none is.
  policyClassFor(model: AnyModel): PolicyClass | null {
    for(let type: unknown = model.constructor; typeof type == "function"; type = Object.getPrototypeOf(type)) {
      const policy = this.registered.get(type);

      if(policy)
        return policy;
    }

    return null;
  }

  // The same gate, asking for someone else: a user, or no one (a guest, refused everything).
  forUser(user: AuthUser | null): AuthorisationGate {
    return new AuthorisationGate({ container: this.container, policies: this.registered, user: async () => user, before: this.callbacks, abilities: this.defined });
  }

  // The answer: allowed or denied, and its words. What's asked is found first — a policy's ability (the first argument a model whose policy has a method by this name, which wins), else one defined on no model (H71),
  // else an error: a model with no policy, an ability its policy hasn't, or a name never defined, so an administrator's checks can't hide a misspelling. Then a guest is denied without asking anything, then the
  // before() callbacks (H70), then the policy or the definition.
  inspect<TModel extends AnyModel, TAbility extends AbilityOf<TModel>>(ability: TAbility, model: TModel, ...rest: AbilityArguments<TModel, TAbility>): Promise<AuthorisationResponse>;
  inspect<TAbility extends DefinedAbility>(ability: TAbility, ...args: DefinedArguments<TAbility>): Promise<AuthorisationResponse>;
  inspect(ability: string, ...args: unknown[]): Promise<AuthorisationResponse> {
    return this.answer(ability, args);
  }

  private async answer(ability: string, args: unknown[]): Promise<AuthorisationResponse> {
    const decide = this.deciderFor(ability, args);
    const user = await this.user();

    if(user === null)
      return AuthorisationResponse.deny();

    for(const callback of this.callbacks) {
      const decided = await callback(user, ability, ...args);

      if(decided instanceof AuthorisationResponse)
        return decided;

      if(typeof decided == "boolean")
        return decided ? AuthorisationResponse.allow() : AuthorisationResponse.deny();
    }

    const answer: unknown = await decide(user);

    if(answer instanceof AuthorisationResponse)
      return answer;

    return answer === true ? AuthorisationResponse.allow() : AuthorisationResponse.deny();
  }

  allows<TModel extends AnyModel, TAbility extends AbilityOf<TModel>>(ability: TAbility, model: TModel, ...rest: AbilityArguments<TModel, TAbility>): Promise<boolean>;
  allows<TAbility extends DefinedAbility>(ability: TAbility, ...args: DefinedArguments<TAbility>): Promise<boolean>;
  async allows(ability: string, ...args: unknown[]): Promise<boolean> {
    return (await this.answer(ability, args)).allowed();
  }

  denies<TModel extends AnyModel, TAbility extends AbilityOf<TModel>>(ability: TAbility, model: TModel, ...rest: AbilityArguments<TModel, TAbility>): Promise<boolean>;
  denies<TAbility extends DefinedAbility>(ability: TAbility, ...args: DefinedArguments<TAbility>): Promise<boolean>;
  async denies(ability: string, ...args: unknown[]): Promise<boolean> {
    return (await this.answer(ability, args)).denied();
  }

  // The answer when it allows; otherwise its AuthorisationError, thrown — a 403 in its words.
  authorise<TModel extends AnyModel, TAbility extends AbilityOf<TModel>>(ability: TAbility, model: TModel, ...rest: AbilityArguments<TModel, TAbility>): Promise<AuthorisationResponse>;
  authorise<TAbility extends DefinedAbility>(ability: TAbility, ...args: DefinedArguments<TAbility>): Promise<AuthorisationResponse>;
  async authorise(ability: string, ...args: unknown[]): Promise<AuthorisationResponse> {
    return (await this.answer(ability, args)).authorise();
  }

  // What will answer: a policy's method, or the definition; an error when there's neither.
  private deciderFor(ability: string, args: unknown[]): (user: AuthUser) => unknown {
    const first = args[0];
    const model = typeof first == "object" && first !== null ? first as AnyModel : null;
    const registered = model ? this.policyClassFor(model) : null;

    if(registered) {
      const policy = this.policyFor(model as AnyModel);
      const method: unknown = Reflect.get(policy, ability);

      if(typeof method == "function")
        return user => Reflect.apply(method, policy, [user, ...args]);
    }

    const definition = this.defined.get(ability);

    if(definition)
      return user => Reflect.apply(definition, undefined, [user, ...args]);

    if(model && !registered)
      throw new Error(`There's no policy for ${model.constructor.name}: name one in CovenAuth's policies and register it with Gate.policies(), or define "${ability}" with Gate.define().`);

    if(registered)
      throw new Error(`${registered.name} has no ability "${ability}": add it as a method, or define it with Gate.define().`);

    throw new Error(`There's no ability "${ability}": define it with Gate.define(), or ask a model whose policy has it.`);
  }

  // A policy for the model, made for this check: from the request's scope or the container when bound there.
  private policyFor(model: AnyModel): Policy {
    const policy = this.policyClassFor(model);

    if(!policy)
      throw new Error(`There's no policy for ${model.constructor.name}: name one in CovenAuth's policies and register it with Gate.policies().`);

    const container = currentRequest()?.scope ?? this.container;

    return container.has(policy) ? container.make(policy) : new policy();
  }
}
