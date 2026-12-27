import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// One archive record with its files and linked documents, and everything a person can do to it.
class ArchiveItemCubit extends ResourceCubit<ArchiveItemDto> {
  ArchiveItemCubit(ArchiveRepository repo, this._notice, this.id)
    : _repo = repo,
      super(() async => ArchiveItemDto.fromPayload(await repo.item(id)));
  final ArchiveRepository _repo;
  final NoticeCubit _notice;
  final String id;

  /// Runs one change, then refreshes. A failure is shown and leaves the record as it was.
  Future<bool> _change(
    Future<void> Function() action, {
    String? done,
    bool refresh = true,
  }) async {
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

  Future<void> upload(String filename, List<int> bytes) => _change(
    () => _repo.addFile(id, filename, bytes),
    done: 'archive.fileAdded',
  );

  /// The file's bytes, or null (with the reason shown) when the download failed.
  Future<List<int>?> download(String fileId) async {
    try {
      return await _repo.download(fileId);
    } catch (e) {
      _notice.fail(e);
      return null;
    }
  }

  Future<void> link(String documentNumber) =>
      _change(() => _repo.link(id, documentNumber), done: 'archive.linked');
  Future<void> unlink(String documentId) =>
      _change(() => _repo.unlink(id, documentId));

  /// True when the record is gone.
  Future<bool> delete() =>
      _change(() => _repo.delete(id), done: 'archive.deleted', refresh: false);
}
