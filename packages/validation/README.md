# @hex-js/validation

Hex's validation: Laravel's rules and messages, `validate(data, rules)` and `Validator`, and the validated
data typed from the rule strings. Requests have it as `request.validate(rules)`, and form requests write their
rules with `rules({ … })`, which keeps their text for `validated()`'s type. Apps install
[`@hex-js/hex`](../hex/README.md), which has it.
