import type { Container } from "@coven-js/container";
import type { AnyModel } from "@coven-js/database";
import { currentRequest } from "@coven-js/http/internal/http";
import type { AbilityArguments, AbilityOf, AuthorisationGateOptions, AuthUser, BeforeCallback, PolicyClass } from "#auth";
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

  constructor({ container, policies = new Map(), user = () => Auth.user(), before = [] }: AuthorisationGateOptions) {
    this.container = container;
    this.registered = policies;
    this.user = user;
    this.callbacks = before;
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
    return new AuthorisationGate({ container: this.container, policies: this.registered, user: async () => user, before: this.callbacks });
  }

  // The policy's answer: allowed or denied, and its words — or a before() callback's, which is asked first. A guest is denied without asking either; a model with no
  // policy, or an ability its policy hasn't, is an error.
  async inspect<TModel extends AnyModel, TAbility extends AbilityOf<TModel>>(ability: TAbility, model: TModel, ...rest: AbilityArguments<TModel, TAbility>): Promise<AuthorisationResponse> {
    const policy = this.policyFor(model);
    const method: unknown = Reflect.get(policy, ability);

    if(typeof method != "function")
      throw new Error(`${policy.constructor.name} has no ability "${ability}": add it as a method.`);

    const user = await this.user();

    if(user === null)
      return AuthorisationResponse.deny();

    for(const callback of this.callbacks) {
      const decided = await callback(user, ability, model, ...rest);

      if(decided instanceof AuthorisationResponse)
        return decided;

      if(typeof decided == "boolean")
        return decided ? AuthorisationResponse.allow() : AuthorisationResponse.deny();
    }

    const answer: unknown = await Reflect.apply(method, policy, [user, model, ...rest]);

    if(answer instanceof AuthorisationResponse)
      return answer;

    return answer === true ? AuthorisationResponse.allow() : AuthorisationResponse.deny();
  }

  async allows<TModel extends AnyModel, TAbility extends AbilityOf<TModel>>(ability: TAbility, model: TModel, ...rest: AbilityArguments<TModel, TAbility>): Promise<boolean> {
    return (await this.inspect(ability, model, ...rest)).allowed();
  }

  async denies<TModel extends AnyModel, TAbility extends AbilityOf<TModel>>(ability: TAbility, model: TModel, ...rest: AbilityArguments<TModel, TAbility>): Promise<boolean> {
    return (await this.inspect(ability, model, ...rest)).denied();
  }

  // The policy's answer when it allows; otherwise its AuthorisationError, thrown — a 403 in its words.
  async authorise<TModel extends AnyModel, TAbility extends AbilityOf<TModel>>(ability: TAbility, model: TModel, ...rest: AbilityArguments<TModel, TAbility>): Promise<AuthorisationResponse> {
    return (await this.inspect(ability, model, ...rest)).authorise();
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
