import type { AnyModel } from "@hex-js/database";
import type { AbilityArguments, AbilityOf, AuthUser, PolicyClass } from "#auth";
import AuthorisationGate from "#auth/AuthorisationGate";
import type AuthorisationResponse from "#auth/AuthorisationResponse";
import { authApplication } from "#internal/auth";

// The Gate facade (H25), as Laravel's: the gate of the app that last registered AuthServiceProvider, asking for
// the request's user unless forUser() names another.
//
//   Gate.policies(MembershipPolicy, OrganisationPolicy);        // AuthServiceProvider's boot(), or the app's
//   await Gate.authorise("update", membership);                 // 403 in the policy's words if it says no
//   if(await Gate.allows("invite", organisation)) …
//
// Each ability is checked against the model's policy, as HexAuth names it: one it hasn't, or arguments its method
// doesn't take, is a type error.
export default class Gate {
  static policies(...policies: PolicyClass[]): AuthorisationGate {
    return gate().policies(...policies);
  }

  static forUser(user: AuthUser | null): AuthorisationGate {
    return gate().forUser(user);
  }

  static inspect<TModel extends AnyModel, TAbility extends AbilityOf<TModel>>(ability: TAbility, model: TModel, ...rest: AbilityArguments<TModel, TAbility>): Promise<AuthorisationResponse> {
    return gate().inspect(ability, model, ...rest);
  }

  static allows<TModel extends AnyModel, TAbility extends AbilityOf<TModel>>(ability: TAbility, model: TModel, ...rest: AbilityArguments<TModel, TAbility>): Promise<boolean> {
    return gate().allows(ability, model, ...rest);
  }

  static denies<TModel extends AnyModel, TAbility extends AbilityOf<TModel>>(ability: TAbility, model: TModel, ...rest: AbilityArguments<TModel, TAbility>): Promise<boolean> {
    return gate().denies(ability, model, ...rest);
  }

  static authorise<TModel extends AnyModel, TAbility extends AbilityOf<TModel>>(ability: TAbility, model: TModel, ...rest: AbilityArguments<TModel, TAbility>): Promise<AuthorisationResponse> {
    return gate().authorise(ability, model, ...rest);
  }
}

function gate() {
  return authApplication().make(AuthorisationGate);
}
