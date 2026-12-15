import 'package:flow_mobile/features/access_requests/domain/entities/access_options.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/access_requests/domain/repositories/access_request_repository.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// The account-screen card: the requests this person sent plus what the form offers.
class MyRequests {
  const MyRequests(this.items, this.options);
  final List<JsonMap> items;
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

  Future<void> cancel(String id) async {
    try {
      await _repo.cancel(id);
      _notice.show('req.cancelled');
      await reload();
    } catch (e) {
      _notice.fail(e);
    }
  }

  void sent() {
    _notice.show('req.sent');
    reload();
  }
}
