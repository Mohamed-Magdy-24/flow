import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';

/// Pending role guides, badged on the drawer's Guide row. Read once
/// per account signature; [invalidate] makes the next [check] re-read,
/// for when a guide was just opened or a grant just landed.
class ShellGuideBadge {
  int count = 0;
  String? _checkedFor;

  void invalidate() => _checkedFor = null;

  void check({
    required bool hasAccount,
    required String signature,
    required ProfileRepository profile,
    required bool Function() isMounted,
    required void Function() onChanged,
  }) {
    if (!hasAccount) return;
    if (_checkedFor == signature) return;
    _checkedFor = signature;
    profile
        .guideState()
        .then((guides) {
          if (!isMounted()) return;
          final pending = guides.pending.length;
          if (pending != count) {
            count = pending;
            onChanged();
          }
        })
        .catchError((Object _) {
          // No guide state on this server: no badge, the Guide still
          // works.
        });
  }
}
