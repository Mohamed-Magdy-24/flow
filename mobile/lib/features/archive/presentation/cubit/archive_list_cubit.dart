import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// What the archive search is asking for.
class ArchiveQuery {
  const ArchiveQuery({
    this.text = '',
    this.siteId,
    this.type,
    this.dateFrom,
    this.dateTo,
    this.mine = false,
    this.hasFiles,
    this.sort,
  });
  final String text;
  final String? siteId;
  final String? type;
  final String? dateFrom;
  final String? dateTo;
  final bool mine;
  final bool? hasFiles;
  final String? sort;
}

/// The archive list: search text and factory filter drive one request; every change shows the loading state again.
class ArchiveListCubit extends ResourceCubit<ArchiveListDto> {
  ArchiveListCubit(ArchiveRepository repo, this._notice)
    : _repo = repo,
      super(
        () async => ArchiveListDto.fromPayload(
          await repo.search(query: '', siteId: null),
        ),
      );
  final ArchiveRepository _repo;
  final NoticeCubit _notice;
  ArchiveQuery _query = const ArchiveQuery();

  ArchiveQuery get query => _query;

  Future<void> search(ArchiveQuery query) async {
    _query = query;
    retarget(
      () async => ArchiveListDto.fromPayload(
        await _repo.search(
          query: query.text.trim(),
          siteId: query.siteId,
          type: query.type,
          dateFrom: query.dateFrom,
          dateTo: query.dateTo,
          mine: query.mine,
          hasFiles: query.hasFiles,
          sort: query.sort,
        ),
      ),
    );
    await reload();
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
