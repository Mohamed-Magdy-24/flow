/// What the access screen is opened with: which of its two halves this person holds, and the
/// running stage whose grant the rule builder opens prefilled for (`?stepId=`, as on the web).
final class AccessArgs {
  const AccessArgs({
    this.canAccess = true,
    this.canRules = true,
    this.canWriteRules = false,
    this.grantStepId,
  });

  /// admin.access: the account list; access.rules.view/.manage: the rules under it.
  final bool canAccess;
  final bool canRules;
  final bool canWriteRules;
  final String? grantStepId;
}
