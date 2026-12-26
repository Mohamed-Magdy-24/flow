import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';

class AuditState {
  const AuditState({
    this.rows = const [],
    this.page = 0,
    this.total = 0,
    this.loading = true,
    this.failure,
  });
  final List<PayloadDto> rows;
  final int page, total;
  final bool loading;
  final Failure? failure;
}

/// The audit log: pages of rows, optionally for one document number.
class AuditCubit extends Cubit<AuditState> {
  AuditCubit(this._repo) : super(const AuditState()) {
    more(document: '', reset: true);
  }
  final CollaborationRepository _repo;

  Future<void> more({required String document, bool reset = false}) async {
    final base = reset ? const AuditState() : state;
    emit(
      AuditState(
        rows: base.rows,
        page: base.page,
        total: base.total,
        loading: true,
      ),
    );
    try {
      final d = document.trim();
      final m = await _repo.auditPage(
        page: base.page + 1,
        document: d.isEmpty ? null : d,
      );
      if (isClosed) return;
      final rows = [...base.rows, ...m.list('items')];
      emit(
        AuditState(
          rows: rows,
          page: base.page + 1,
          total: (m['total'] as num?)?.toInt() ?? rows.length,
          loading: false,
        ),
      );
    } catch (e) {
      if (!isClosed) {
        emit(
          AuditState(
            rows: base.rows,
            page: base.page,
            total: base.total,
            loading: false,
            failure: Failure.from(e),
          ),
        );
      }
    }
  }
}
