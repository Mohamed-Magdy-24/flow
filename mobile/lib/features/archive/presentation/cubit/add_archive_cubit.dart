import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/features/archive/presentation/cubit/archive_sheet_state.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';

/// Saves one new record. [save] returns true when it went through.
class AddArchiveCubit extends Cubit<ArchiveSheetState> {
  AddArchiveCubit(this._repo, this._notice) : super(const ArchiveSheetState());
  final ArchiveRepository _repo;
  final NoticeCubit _notice;

  Future<bool> save({
    required String siteId,
    required String typeCode,
    required String title,
    required String reference,
    required DateTime date,
    required String notes,
  }) async {
    emit(const ArchiveSheetState(busy: true));
    try {
      await _repo.create(
        siteId: siteId,
        typeCode: typeCode.trim(),
        title: title.trim(),
        referenceNo: reference.trim().isEmpty ? null : reference.trim(),
        docDate: isoDate(date),
        notes: notes.trim().isEmpty ? null : notes.trim(),
      );
      return true;
    } catch (e) {
      emit(const ArchiveSheetState());
      _notice.fail(e);
      return false;
    }
  }
}
