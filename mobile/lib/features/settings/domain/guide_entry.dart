import 'package:flow_mobile/core/domain/capability.dart';

/// One Guide topic. [capabilities] is any-of: the topic shows when the
/// account holds one of them; empty means everyone. [target] names
/// what its Open button opens: a configure screen, a desk list by its
/// addressable route (`deskMine` and friends), or the new-paper form,
/// matching the exact route the web Guide entry links to.
class GuideEntry {
  const GuideEntry(
    this.id, {
    this.capabilities = const [],
    this.target,
    this.orUsableIntegration = false,
  });
  final String id;
  final List<Capability> capabilities;
  final String? target;

  /// Also visible when the person has a usable integration connection,
  /// matching the web catalogue's `orUsableIntegration`.
  final bool orUsableIntegration;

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
