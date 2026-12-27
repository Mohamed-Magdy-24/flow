import 'package:flow_mobile/core/utils/json.dart';

/// What this device has already seen of the account's grants, and which
/// tutorial steps are done. Kept on the device (see GuideProgressStore):
/// the server remains the source of truth for roles and capabilities, this
/// only answers "is this grant new to the person holding this phone?".
class GuideProgress {
  const GuideProgress({this.seenGrants, this.doneSteps = const {}});

  /// `role:<code>` / `cap:<key>` the person has been shown. Null means this
  /// device has never recorded a baseline, so nothing counts as new yet —
  /// the first load records the baseline instead of announcing every grant
  /// the account already had.
  final Set<String>? seenGrants;

  /// Tutorial step ids (`<role>:<entry>`) marked done.
  final Set<String> doneSteps;

  GuideProgress copyWith({Set<String>? seenGrants, Set<String>? doneSteps}) =>
      GuideProgress(
        seenGrants: seenGrants ?? this.seenGrants,
        doneSteps: doneSteps ?? this.doneSteps,
      );
}

/// Every grant [me] currently holds, as `role:<code>` / `cap:<key>`.
Set<String> grantsOf(PayloadDto me) {
  final grants = <String>{
    for (final role in (me.value('roles') as List<dynamic>? ?? const []))
      'role:$role',
  };
  final effective = me.value('effective');
  if (effective is Map) {
    for (final entry in effective.entries) {
      if (entry.value == true) grants.add('cap:${entry.key}');
    }
  }
  return grants;
}

/// Grants the account holds now that this device has not shown before.
/// Empty until a baseline exists, so an existing account opening the app
/// after an update is not told everything it has is new.
Set<String> newGrantsOf(PayloadDto me, GuideProgress progress) {
  final seen = progress.seenGrants;
  if (seen == null) return const {};
  return grantsOf(me).difference(seen);
}

/// Roles of [me], in the order the server sent them.
List<String> rolesOf(PayloadDto me) => [
  for (final role in (me.value('roles') as List<dynamic>? ?? const [])) '$role',
];
