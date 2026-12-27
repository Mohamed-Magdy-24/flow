/// One Guide topic. [capabilities] is any-of: the topic shows when the
/// account holds one of them; empty means everyone. [target] names the
/// configure screen its Open button pushes (null: explanation only, the
/// thing itself lives on the desk, not in Settings).
class GuideEntry {
  const GuideEntry(this.id, {this.capabilities = const [], this.target});
  final String id;
  final List<String> capabilities;
  final String? target;

  String get titleKey => 'guide.entry.$id.title';
  String get bodyKey => 'guide.entry.$id.body';
}

/// One tutorial step: a guide entry on a role's path. [stepId] is what
/// progress persists, so the same entry on two roles is two steps.
class TutorialStep {
  const TutorialStep(this.role, this.entry);
  final String role;
  final GuideEntry entry;
  String get stepId => '$role:${entry.id}';
  static const points = 10;
}
