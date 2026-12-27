import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/network/api_client.dart';

/// Whether a bulk approval is in flight; the bar disables its button
/// while it is.
class BulkApproveState {
  const BulkApproveState({this.busy = false});

  final bool busy;
}

/// Bulk approve (#56) on the phone: the papers ticked in the approvals
/// list are approved in one call to the same endpoint the web uses,
/// which validates each paper on its own — the notice reports how
/// many went through and the caller reloads the list either way.
class BulkApproveCubit extends Cubit<BulkApproveState> {
  BulkApproveCubit(this._api, this._notice) : super(const BulkApproveState());

  final ApiClient _api;
  final NoticeCubit _notice;

  Future<void> approve(List<PayloadDto> selected) async {
    if (state.busy || isClosed) return;
    emit(const BulkApproveState(busy: true));
    try {
      final result = await _api.postDto('/documents/bulk-approve', {
        'items': [
          for (final row in selected)
            {'id': row.stringOr('id'), 'version': row.integer('version')},
        ],
      });
      final ok = result
          .list('results')
          .where((item) => item.boolean('ok'))
          .length;
      _notice.show(
        'extrasBulkDone',
        args: {'count': '$ok', 'total': '${selected.length}'},
      );
    } catch (_) {
      _notice.show('extrasFailed');
    } finally {
      if (!isClosed) emit(const BulkApproveState());
    }
  }
}
