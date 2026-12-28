/// How a rule write answered: it applied at once, or it widened access
/// and waits in Pending changes for a checker (the 202 outcome).
class RuleWriteOutcome {
  const RuleWriteOutcome({required this.pending});

  final bool pending;
}
