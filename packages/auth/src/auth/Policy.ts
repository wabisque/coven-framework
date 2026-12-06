import type { AnyModel, ModelConstructor } from "@coven-js/database";
import type { PolicyBase } from "#auth";
import AuthorisationResponse from "#auth/AuthorisationResponse";

// A policy (H25), as Laravel's: what may be done to one model, an ability a method given the user and the
// model — and anything more it needs — answering true, false, or why not:
//
//   export default class MembershipPolicy extends Policy.for(Membership) {
//     async update(user: User, membership: Membership) {
//       if(membership.role == "owner")
//         return this.deny("The owner's role can't change: they'd transfer ownership.");
//       …
//     }
//   }
//
// The class it extends records its model, as Model.table() records a model's table, so the Gate finds the
// policy by the model it's given and TypeScript checks the abilities asked of it. The app names its policies in
// CovenAuth and registers them with Gate.policies(); one is made for each check, from the container when bound.
export default abstract class Policy<TModel extends AnyModel = AnyModel> {
  // The model it's for.
  abstract readonly model: ModelConstructor<TModel>;

  // A policy class to extend, for this model.
  static for<TModel extends AnyModel>(model: ModelConstructor<TModel>): PolicyBase<TModel> {
    abstract class ForModel extends Policy<TModel> {
      static readonly model = model;
      readonly model = model;
    }

    return ForModel;
  }

  // Yes, saying so — true does the same without words.
  protected allow(message: string | null = null): AuthorisationResponse {
    return AuthorisationResponse.allow(message);
  }

  // No, saying why — false does the same without words, which reads as "This action is unauthorised.".
  protected deny(message: string | null = null): AuthorisationResponse {
    return AuthorisationResponse.deny(message);
  }
}
