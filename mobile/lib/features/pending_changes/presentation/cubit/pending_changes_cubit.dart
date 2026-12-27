import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/pending_changes/domain/entities/pending_change.dart';
import 'package:flow_mobile/features/pending_changes/domain/repositories/pending_change_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';

/// What the queue screen shows: the proposals, the waiting count, whose they
/// are, and which tab (to check / mine) is open.
class PendingChangesData {
  const PendingChangesData({
    required this.queue,
    required this.myId,
    required this.mine,
  });

  final PendingChangeQueue queue;
  final String myId;
  final bool mine;

  bool isMine(PendingChange change) => change.makerId == myId;
}

/// The checker inbox. A decision is guarded per proposal so a double tap
/// cannot decide twice; the server also refuses a second decision.
class PendingChangesCubit extends ResourceCubit<PendingChangesData> {
  PendingChangesCubit(
    PendingChangeRepository repo,
    ProfileRepository profile,
    this._notice,
  ) : _repo = repo,
      _profile = profile,
      super(() => _load(repo, profile, mine: false));

  final PendingChangeRepository _repo;
  final NoticeCubit _notice;
  final Set<String> _deciding = {};
  bool _mine = false;

  static Future<PendingChangesData> _load(
    PendingChangeRepository repo,
    ProfileRepository profile, {
    required bool mine,
  }) async {
    final queue = await repo.queue(mine: mine);
    final me = await profile.me();
    return PendingChangesData(
      queue: queue,
      myId: me.stringOr('id'),
      mine: mine,
    );
  }

  Future<void> showMine(bool mine) async {
    if (_mine == mine) return;
    _mine = mine;
    retarget(() => _load(_repo, _profile, mine: mine));
    await reload();
  }

  final ProfileRepository _profile;

  bool isDeciding(String id) => _deciding.contains(id);

  Future<bool> decide(
    PendingChange change,
    PendingDecision decision, {
    String note = '',
  }) async {
    if (!_deciding.add(change.id)) return false;
    try {
      await _repo.decide(change.id, decision, note: note);
      if (!_notice.isClosed) _notice.show(decision.doneKey);
      if (!isClosed) await reload();
      return true;
    } catch (e) {
      if (!_notice.isClosed) _notice.fail(e);
      return false;
    } finally {
      _deciding.remove(change.id);
    }
  }
}
