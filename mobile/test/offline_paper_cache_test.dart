import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/features/documents/data/offline_paper_cache.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_attachment_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_links_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_record_dto.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';

class _MemoryStore implements PaperCacheStore {
  List<CachedPaper> entries = [];

  @override
  Future<List<CachedPaper>> read() async => entries;

  @override
  Future<void> write(List<CachedPaper> next) async => entries = next;

  @override
  Future<void> clear() async => entries = [];
}

DocumentRecordDto _doc(String id) => DocumentRecordDto.fromPayload(
  PayloadDto({'id': id, 'status': 'IN_REVIEW', 'summary': 'paper $id'}),
);

class _Docs implements DocumentRepository {
  Object? failure;

  @override
  Future<DocumentRecordDto> get(String id) {
    final error = failure;
    if (error != null) return Future.error(error);
    return Future.value(_doc(id));
  }

  @override
  Future<List<DocumentAttachmentDto>> attachments(String id) async => const [];

  @override
  Future<DocumentLinksDto> links(String id) async =>
      const DocumentLinksDto.empty();

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Profile implements ProfileRepository {
  Object? failure;

  @override
  Future<MeAccount> me() {
    final error = failure;
    if (error != null) return Future.error(error);
    return Future.value(
      MeAccount.fromPayload(
        const PayloadDto({'effective': <String, dynamic>{}}),
      ),
    );
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  group('OfflinePaperCache (#57)', () {
    test('site-scoped: another scope never serves the copy', () async {
      final cache = OfflinePaperCache(_MemoryStore());
      await cache.put(
        documentId: 'd1',
        scope: 'srv|site-a',
        doc: _doc('d1'),
        cachedAt: DateTime.utc(2026, 12, 28),
      );
      expect(await cache.read('d1', scope: 'srv|site-a'), isNotNull);
      expect(await cache.read('d1', scope: 'srv|site-b'), isNull);
      expect(await cache.read('d1', scope: 'other|site-a'), isNull);
    });

    test('bounded recent list, newest first, re-read replaces', () async {
      final cache = OfflinePaperCache(_MemoryStore());
      for (var i = 0; i < OfflinePaperCache.maxEntries + 5; i++) {
        await cache.put(
          documentId: 'd$i',
          scope: 'srv|all',
          doc: _doc('d$i'),
          cachedAt: DateTime.utc(2026, 12, 28).add(Duration(minutes: i)),
        );
      }
      final recent = await cache.recent(scope: 'srv|all');
      expect(recent, hasLength(OfflinePaperCache.maxEntries));
      expect(recent.first.documentId, 'd24');
      expect(await cache.read('d0', scope: 'srv|all'), isNull);
    });

    test('clear on sign-out removes everything', () async {
      final store = _MemoryStore();
      final cache = OfflinePaperCache(store);
      await cache.put(
        documentId: 'd1',
        scope: 'srv|all',
        doc: _doc('d1'),
        cachedAt: DateTime.utc(2026, 12, 28),
      );
      await cache.clear();
      expect(store.entries, isEmpty);
      expect(await cache.read('d1', scope: 'srv|all'), isNull);
    });

    test('oversize payload is not cached', () async {
      final cache = OfflinePaperCache(_MemoryStore());
      final big = DocumentRecordDto.fromPayload(
        PayloadDto({'id': 'd1', 'summary': 'x' * (300 * 1024)}),
      );
      expect(
        await cache.put(
          documentId: 'd1',
          scope: 'srv|all',
          doc: big,
          cachedAt: DateTime.utc(2026, 12, 28),
        ),
        isFalse,
      );
    });
  });

  group('DocumentCubit offline reading (#57)', () {
    DocumentCubit cubit(
      _Docs docs,
      _Profile profile,
      OfflinePaperCache cache,
    ) => DocumentCubit(
      docs,
      profile,
      NoticeCubit(),
      'd1',
      pollInterval: const Duration(hours: 1),
      clock: () => DateTime.utc(2026, 12, 28, 12),
      paperCache: cache,
      cacheScope: () => 'srv|site-a',
    );

    test('fresh read is cached; network failure then opens it stale', () async {
      final cache = OfflinePaperCache(_MemoryStore());
      final online = cubit(_Docs(), _Profile(), cache);
      await online.stream.firstWhere((s) => s is ResourceLoaded);
      await online.close();
      expect(await cache.read('d1', scope: 'srv|site-a'), isNotNull);

      final offline = cubit(
        _Docs()..failure = Exception('no route'),
        _Profile()..failure = Exception('no route'),
        cache,
      );
      final state = await offline.stream.firstWhere(
        (s) => s is ResourceLoaded || s is ResourceFailed,
      );
      expect(state, isA<ResourceLoaded<DocumentDetail>>());
      final detail = (state as ResourceLoaded<DocumentDetail>).data;
      expect(detail.isStale, isTrue);
      expect(detail.lastRefreshedAt, DateTime.utc(2026, 12, 28, 12));
      expect(detail.doc.summary, 'paper d1');
      await offline.close();
    });

    test('a server refusal never serves the cached copy', () async {
      final cache = OfflinePaperCache(_MemoryStore());
      await cache.put(
        documentId: 'd1',
        scope: 'srv|site-a',
        doc: _doc('d1'),
        cachedAt: DateTime.utc(2026, 12, 28),
      );
      final refused = cubit(
        _Docs()..failure = ApiException(403),
        _Profile(),
        cache,
      );
      final state = await refused.stream.firstWhere(
        (s) => s is ResourceLoaded || s is ResourceFailed,
      );
      expect(state, isA<ResourceFailed<DocumentDetail>>());
      await refused.close();
    });
  });
}
