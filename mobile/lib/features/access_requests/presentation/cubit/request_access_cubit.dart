import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/features/access_requests/domain/entities/access_options.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_request.dart';
import 'package:flow_mobile/features/access_requests/domain/repositories/access_request_repository.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// The account-screen card: the requests this person sent plus what the form offers.
class MyRequests {
  const MyRequests(this.items, this.options);
  final List<AccessRequest> items;
  final AccessOptions options;
}

class RequestAccessCubit extends ResourceCubit<MyRequests> {
  RequestAccessCubit(AccessRequestRepository repo, this._notice)
    : _repo = repo,
      super(() => _load(repo));
  final AccessRequestRepository _repo;
  final NoticeCubit _notice;

  static Future<MyRequests> _load(AccessRequestRepository repo) async {
    final items = await repo.mine();
    final options = await repo.options();
    return MyRequests(items, options);
  }

  final Set<String> _cancelling = {};

  /// Whether a withdrawal is in flight; the card's button stays
  /// disabled until it lands. The card listens to this instead of
  /// holding the flag in widget state.
  final cancelling = ValueNotifier(false);

  bool _asking = false;

  /// The ask sheet is open: a second ask is dropped until it closes.
  bool beginAsk() {
    if (_asking) return false;
    _asking = true;
    return true;
  }

  void endAsk() => _asking = false;

  bool isCancelling(String id) => _cancelling.contains(id);

  Future<bool> cancel(String id) async {
    if (!_cancelling.add(id)) return false;
    if (!isClosed) cancelling.value = true;
    try {
      await _repo.cancel(id);
      if (!_notice.isClosed) _notice.show('req.cancelled');
      if (!isClosed) await reload();
      return true;
    } catch (e) {
      if (!_notice.isClosed) _notice.fail(e);
      return false;
    } finally {
      _cancelling.remove(id);
      if (!isClosed) cancelling.value = _cancelling.isNotEmpty;
    }
  }

  void sent() {
    if (isClosed) return;
    if (!_notice.isClosed) _notice.show('req.sent');
    reload();
  }

  @override
  Future<void> close() {
    cancelling.dispose();
    return super.close();
  }
}
