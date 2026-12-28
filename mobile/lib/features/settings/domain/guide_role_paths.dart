import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/settings/domain/guide_catalogue.dart';
import 'package:flow_mobile/features/settings/domain/guide_entry.dart';
import 'package:flow_mobile/features/settings/domain/guide_role_path_catalogue.dart';

export 'package:flow_mobile/features/settings/domain/guide_role_path_catalogue.dart';

/// The path for [role], or the standard path for a role this build does
/// not know yet.
List<String> guidePathFor(String role) =>
    guideRolePaths[role] ?? standardGuidePath;

/// The tutorial for the logged-in account: one path per role it holds,
/// steps filtered to what its capabilities actually reach (a finance
/// manager without the audit capability is not sent to a locked screen).
/// A newly granted role simply appears here as a fresh path.
Map<String, List<TutorialStep>> tutorialFor(MeAccount me, Strings t) {
  final visible = {for (final e in guideEntriesFor(me, t)) e.id: e};
  return {
    for (final role in me.roles)
      role: [
        for (final id in guidePathFor(role))
          if (visible[id] != null) TutorialStep(role, visible[id]!),
      ],
  };
}

/// Step ids on one role's path for this account, language-free, so the
/// cubit can tell when a pending role's tutorial is complete and ack it.
List<String> tutorialStepIdsFor(MeAccount me, String role) => [
  for (final id in guidePathFor(role))
    if (guideEntryById(id) case final entry? when guideEntryVisible(me, entry))
      '$role:$id',
];
