import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/error/failure.dart';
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

class RequestAccessCubit extends Cubit<ResourceState<MyRequests>> {
  RequestAccessCubit(this._repo, this._notice) : super(const ResourceLoading()) {
    reload();
  }
  final AccessRequestRepository _repo;
  final NoticeCubit _notice;

  Future<void> reload() async {
    emit(const ResourceLoading());
    try {
      final items = await _repo.mine();
      final options = await _repo.options();
      if (!isClosed) emit(ResourceLoaded(MyRequests(items, options)));
    } catch (e) {
      if (!isClosed) emit(ResourceFailed(Failure.from(e)));
    }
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
