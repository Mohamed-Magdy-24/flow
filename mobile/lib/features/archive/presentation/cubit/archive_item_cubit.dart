import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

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
