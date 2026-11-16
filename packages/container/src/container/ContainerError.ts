// What the container throws when it can't make something: nothing bound to it, a binding that needs itself,
// or a scoped binding made outside a scope.
export default class ContainerError extends Error {
  override name = "ContainerError";
}
