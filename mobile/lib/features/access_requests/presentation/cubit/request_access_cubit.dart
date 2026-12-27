import 'package:flow_mobile/features/access_requests/domain/entities/access_options.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/access_requests/domain/repositories/access_request_repository.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// The account-screen card: the requests this person sent plus what the form offers.
class MyRequests {
  const MyRequests(this.items, this.options);
  final List<PayloadDto> items;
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

  bool isCancelling(String id) => _cancelling.contains(id);

  Future<bool> cancel(String id) async {
    if (!_cancelling.add(id)) return false;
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
    }
  }

  void sent() {
    if (isClosed) return;
    if (!_notice.isClosed) _notice.show('req.sent');
    reload();
  }
}
