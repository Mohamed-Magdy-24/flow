import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// What the archive search is asking for.
class ArchiveQuery {
  const ArchiveQuery({this.text = '', this.siteId});
  final String text;
  final String? siteId;
}

/// The archive list: search text and factory filter drive one request; every change shows the loading state again.
class ArchiveListCubit extends Cubit<ResourceState<JsonMap>> {
  ArchiveListCubit(this._repo, this._notice) : super(const ResourceLoading()) {
    search(const ArchiveQuery());
  }
  final ArchiveRepository _repo;
  final NoticeCubit _notice;
  ArchiveQuery _query = const ArchiveQuery();

  ArchiveQuery get query => _query;

  Future<void> search(ArchiveQuery query) async {
    _query = query;
    emit(const ResourceLoading());
    try {
      final data = await _repo.search(query: query.text.trim(), siteId: query.siteId);
      if (!isClosed) emit(ResourceLoaded(data));
    } catch (e) {
      if (!isClosed) emit(ResourceFailed(Failure.from(e)));
    }
  }

  Future<void> refresh() => search(_query);

  /// The current auto-archive rule in days, or null (with the reason shown) when it could not be read.
  Future<int?> readPolicy() async {
    try {
      return await _repo.autoArchiveDays();
    } catch (e) {
      _notice.fail(e);
      return null;
    }
  }

  /// Saves the rule when it is a whole number of days between 0 and 3650; anything else is ignored.
  Future<void> savePolicy(String typed) async {
    final v = int.tryParse(typed.trim());
    if (v == null || v < 0 || v > 3650) return;
    try {
      await _repo.setAutoArchiveDays(v);
      _notice.show('archive.ruleSaved');
    } catch (e) {
      _notice.fail(e);
    }
  }
}

/// One archive record with its files and linked documents, and everything a person can do to it.
class ArchiveItemCubit extends Cubit<ResourceState<JsonMap>> {
  ArchiveItemCubit(this._repo, this._notice, this.id) : super(const ResourceLoading()) {
    reload();
  }
  final ArchiveRepository _repo;
  final NoticeCubit _notice;
  final String id;

  Future<void> reload() async {
    emit(const ResourceLoading());
    try {
      final data = await _repo.item(id);
      if (!isClosed) emit(ResourceLoaded(data));
    } catch (e) {
      if (!isClosed) emit(ResourceFailed(Failure.from(e)));
    }
  }

  /// Runs one change, then refreshes. A failure is shown and leaves the record as it was.
  Future<bool> _change(Future<void> Function() action, {String? done, bool refresh = true}) async {
    try {
      await action();
      if (done != null) _notice.show(done);
      if (refresh && !isClosed) await reload();
      return true;
    } catch (e) {
      _notice.fail(e);
      return false;
    }
  }

  Future<void> upload(String filename, List<int> bytes) => _change(() => _repo.addFile(id, filename, bytes), done: 'archive.fileAdded');

  /// The file's bytes, or null (with the reason shown) when the download failed.
  Future<List<int>?> download(String fileId) async {
    try {
      return await _repo.download(fileId);
    } catch (e) {
      _notice.fail(e);
      return null;
    }
  }

  Future<void> link(String documentNumber) => _change(() => _repo.link(id, documentNumber), done: 'archive.linked');
  Future<void> unlink(String documentId) => _change(() => _repo.unlink(id, documentId));

  /// True when the record is gone.
  Future<bool> delete() => _change(() => _repo.delete(id), done: 'archive.deleted', refresh: false);
}

/// Shared by the add and bulk-import sheets: the factory, the day, the busy flag.
class ArchiveSheetState {
  const ArchiveSheetState({this.busy = false});
  final bool busy;
}

/// Saves one new record. [save] returns true when it went through.
class AddArchiveCubit extends Cubit<ArchiveSheetState> {
  AddArchiveCubit(this._repo, this._notice) : super(const ArchiveSheetState());
  final ArchiveRepository _repo;
  final NoticeCubit _notice;

  Future<bool> save({required String siteId, required String typeCode, required String title, required String reference, required DateTime date, required String notes}) async {
    emit(const ArchiveSheetState(busy: true));
    try {
      await _repo.create(siteId: siteId, typeCode: typeCode.trim(), title: title.trim(), referenceNo: reference.trim().isEmpty ? null : reference.trim(), docDate: isoDate(date), notes: notes.trim().isEmpty ? null : notes.trim());
      return true;
    } catch (e) {
      emit(const ArchiveSheetState());
      _notice.fail(e);
      return false;
    }
  }
}

/// Bulk import of one zip. [run] returns the filled summary key values, or null when it failed.
class BulkArchiveCubit extends Cubit<ArchiveSheetState> {
  BulkArchiveCubit(this._repo, this._notice) : super(const ArchiveSheetState());
  final ArchiveRepository _repo;
  final NoticeCubit _notice;

  Future<JsonMap?> run({required String siteId, required String typeCode, required DateTime date, required String filename, required List<int> bytes}) async {
    emit(const ArchiveSheetState(busy: true));
    try {
      return await _repo.importZip(siteId: siteId, typeCode: typeCode.trim(), docDate: isoDate(date), filename: filename, bytes: bytes);
    } catch (e) {
      emit(const ArchiveSheetState());
      _notice.fail(e);
      return null;
    }
  }
}
