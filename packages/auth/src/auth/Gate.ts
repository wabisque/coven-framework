import type { AnyModel } from "@coven-js/database";
import type { AbilityArguments, AbilityOf, AuthUser, BeforeCallback, DefinedAbility, DefinedAbilityCallback, DefinedArguments, PolicyClass } from "#auth";
import AuthorisationGate from "#auth/AuthorisationGate";
import type AuthorisationResponse from "#auth/AuthorisationResponse";
import { gate } from "#internal/auth";

// The Gate facade (H25), as Laravel's: the gate of the app that last registered AuthServiceProvider, asking for
// the request's user unless forUser() names another.
//
//   Gate.policies(MembershipPolicy, OrganisationPolicy);        // AuthServiceProvider's boot(), or the app's
//   Gate.before((user) => user.role == "admin" ? true : null);  // administrators may do anything; `null` leaves it to the policy
//   Gate.define("view-reports", (user) => user.role == "admin"); // an ability on no model (H71)
//   await Gate.authorise("update", membership);                 // 403 in the policy's words if it says no
//   if(await Gate.allows("invite", organisation)) …
//   if(await Gate.allows("view-reports")) …                     // by name, with what CovenAuth's `abilities` says it takes
//
// Each ability is checked against the model's policy, as CovenAuth names it, or is one defined by name: one it hasn't,
// or arguments its method doesn't take, is a type error.
export default class Gate {
  static policies(...policies: PolicyClass[]): AuthorisationGate {
    return gate().policies(...policies);
  }

  // A callback asked before a policy is (H70): `Gate.before((user) => user.role == "admin" ? true : null)`. `true` allows, `false` denies, null or nothing leaves it to the policy.
  static before(callback: BeforeCallback): AuthorisationGate {
    return gate().before(callback);
  }

  // An ability on no model (H71): `Gate.define("view-reports", (user) => user.role == "admin")`; declare it in CovenAuth's `abilities` to have its name and arguments checked.
  static define<TAbility extends DefinedAbility>(ability: TAbility, callback: DefinedAbilityCallback<TAbility>): AuthorisationGate {
    return gate().define(ability, callback);
  }

  static has(ability: string): boolean {
    return gate().has(ability);
  }

  static forUser(user: AuthUser | null): AuthorisationGate {
    return gate().forUser(user);
  }

  static inspect<TModel extends AnyModel, TAbility extends AbilityOf<TModel>>(ability: TAbility, model: TModel, ...rest: AbilityArguments<TModel, TAbility>): Promise<AuthorisationResponse>;
  static inspect<TAbility extends DefinedAbility>(ability: TAbility, ...args: DefinedArguments<TAbility>): Promise<AuthorisationResponse>;
  static inspect(ability: string, ...args: unknown[]): Promise<AuthorisationResponse> {
    return Reflect.apply(gate().inspect, gate(), [ability, ...args]);
  }

  static allows<TModel extends AnyModel, TAbility extends AbilityOf<TModel>>(ability: TAbility, model: TModel, ...rest: AbilityArguments<TModel, TAbility>): Promise<boolean>;
  static allows<TAbility extends DefinedAbility>(ability: TAbility, ...args: DefinedArguments<TAbility>): Promise<boolean>;
  static allows(ability: string, ...args: unknown[]): Promise<boolean> {
    return Reflect.apply(gate().allows, gate(), [ability, ...args]);
  }

  static denies<TModel extends AnyModel, TAbility extends AbilityOf<TModel>>(ability: TAbility, model: TModel, ...rest: AbilityArguments<TModel, TAbility>): Promise<boolean>;
  static denies<TAbility extends DefinedAbility>(ability: TAbility, ...args: DefinedArguments<TAbility>): Promise<boolean>;
  static denies(ability: string, ...args: unknown[]): Promise<boolean> {
    return Reflect.apply(gate().denies, gate(), [ability, ...args]);
  }

  static authorise<TModel extends AnyModel, TAbility extends AbilityOf<TModel>>(ability: TAbility, model: TModel, ...rest: AbilityArguments<TModel, TAbility>): Promise<AuthorisationResponse>;
  static authorise<TAbility extends DefinedAbility>(ability: TAbility, ...args: DefinedArguments<TAbility>): Promise<AuthorisationResponse>;
  static authorise(ability: string, ...args: unknown[]): Promise<AuthorisationResponse> {
    return Reflect.apply(gate().authorise, gate(), [ability, ...args]);
  }
}

