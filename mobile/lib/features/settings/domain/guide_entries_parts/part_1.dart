part of '../guide_entries.dart';

Map<String, List<TutorialStep>> tutorialFor(PayloadDto me, Strings t) {
  final visible = {for (final e in guideEntriesFor(me, t)) e.id: e};
  return {
    for (final role in rolesOf(me))
      role: [
        for (final id in _rolePaths[role] ?? _rolePaths.value('standard_user')!)
          if (visible[id] != null) TutorialStep(role, visible[id]!),
      ],
  };
}

/// Step ids on one role's path for this account, language-free, so the
/// cubit can tell when a pending role's tutorial is complete and ack it.
List<String> tutorialStepIdsFor(PayloadDto me, String role) => [
  for (final id in _rolePaths[role] ?? _rolePaths.value('standard_user')!)
    if (guideEntryById(id) case final entry? when _visible(me, entry))
      '$role:$id',
];
