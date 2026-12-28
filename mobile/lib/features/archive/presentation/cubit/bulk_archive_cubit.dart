import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/features/archive/presentation/cubit/archive_sheet_state.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';

/// Bulk import of one zip. [run] returns the import summary, or null when it failed.
class BulkArchiveCubit extends Cubit<ArchiveSheetState> {
  BulkArchiveCubit(this._repo, this._notice) : super(const ArchiveSheetState());
  final ArchiveRepository _repo;
  final NoticeCubit _notice;

  Future<ArchiveImportSummaryDto?> run({
    required String siteId,
    required String typeCode,
    required DateTime date,
    required String filename,
    required List<int> bytes,
  }) async {
    emit(const ArchiveSheetState(busy: true));
    try {
      return await _repo.importZip(
        siteId: siteId,
        typeCode: typeCode.trim(),
        docDate: isoDate(date),
        filename: filename,
        bytes: bytes,
      );
    } catch (e) {
      // The sheet can be dismissed while the upload runs.
      if (!isClosed) emit(const ArchiveSheetState());
      _notice.fail(e);
      return null;
    }
  }
}
