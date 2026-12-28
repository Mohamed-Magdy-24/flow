import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/audit_dto.dart';

class AuditState {
  const AuditState({
    this.rows = const [],
    this.page = 0,
    this.total = 0,
    this.loading = true,
    this.failure,
    this.documentFilter = '',
  });
  final List<AuditRowDto> rows;
  final int page, total;
  final bool loading;
  final Failure? failure;

  /// The document number the log is filtered to, as typed.
  final String documentFilter;
}

/// The audit log: pages of rows, optionally for one document number.
class AuditCubit extends Cubit<AuditState> {
  AuditCubit(this._repo) : super(const AuditState()) {
    more(reset: true);
  }
  final CollaborationRepository _repo;

  void filterChanged(String value) {
    if (isClosed) return;
    emit(
      AuditState(
        rows: state.rows,
        page: state.page,
        total: state.total,
        loading: state.loading,
        failure: state.failure,
        documentFilter: value,
      ),
    );
  }

  Future<void> more({bool reset = false}) async {
    final document = state.documentFilter;
    final base = reset ? AuditState(documentFilter: document) : state;
    emit(
      AuditState(
        rows: base.rows,
        page: base.page,
        total: base.total,
        loading: true,
        documentFilter: document,
      ),
    );
    try {
      final d = document.trim();
      final m = await _repo.auditPage(
        page: base.page + 1,
        document: d.isEmpty ? null : d,
      );
      if (isClosed) return;
      final rows = [
        ...base.rows,
        for (final entry in m.entries) AuditRowDto.fromEntry(entry),
      ];
      emit(
        AuditState(
          rows: rows,
          page: base.page + 1,
          total: m.total ?? rows.length,
          loading: false,
          documentFilter: document,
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
            documentFilter: document,
          ),
        );
      }
    }
  }
}
