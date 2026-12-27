import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/features/access_requests/domain/repositories/access_request_repository.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';

/// The request form. [send] returns true when the server took it.
class AskAccessCubit extends Cubit<bool> {
  AskAccessCubit(this._repo, this._notice) : super(false);
  final AccessRequestRepository _repo;
  final NoticeCubit _notice;

  Future<bool> send({
    required String reason,
    required Set<String> roles,
    required Set<String> types,
    required Set<String> sites,
    required Set<String> capabilities,
  }) async {
    if (isClosed || state) return false;
    emit(true);
    try {
      await _repo.submit(
        reason: reason.trim(),
        roles: roles.toList(),
        types: types.toList(),
        sites: sites.toList(),
        capabilities: capabilities.toList(),
      );
      if (!isClosed) emit(false);
      return true;
    } catch (e) {
      if (!isClosed) emit(false);
      if (!_notice.isClosed) _notice.fail(e);
      return false;
    }
  }
}
