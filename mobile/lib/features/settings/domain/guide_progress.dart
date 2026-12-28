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
