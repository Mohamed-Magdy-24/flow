import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/features/documents/data/offline_paper_cache.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_detail.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_actions_dto.dart';

/// Offline reading for one paper (#57): remembers fresh reads and, on
/// a network failure only, serves the cached copy stale. A server
/// refusal (403/404/401) is an answer the cache must never override.
class DocumentOfflineReading {
  const DocumentOfflineReading({
    required this.cache,
    required this.scope,
    required this.id,
    required this.clock,
  });

  final OfflinePaperCache? cache;

  /// Server + active-site scope; another scope's copy is never served.
  final String Function()? scope;
  final String id;
  final DateTime Function() clock;

  /// Best effort: a cache failure never fails the page just loaded.
  Future<void> remember(DocumentDetail detail) async {
    final store = cache;
    final key = scope?.call();
    if (store == null || key == null) return;
    try {
      await store.put(
        documentId: id,
        scope: key,
        doc: detail.doc,
        cachedAt: detail.lastRefreshedAt ?? clock(),
      );
    } catch (e, st) {
      FlowErrorLog.swallowed('document:offlineCachePut', e, st);
    }
  }

  /// The cached copy as a stale detail, or null when there is none,
  /// the scope differs, or the failure was a server answer.
  Future<DocumentDetail?> cachedDetail(
    Object error,
    DocumentCapabilitiesDto capabilities,
  ) async {
    final store = cache;
    final key = scope?.call();
    if (store == null || key == null) return null;
    if (Failure.from(error) is! NetworkFailure) return null;
    try {
      final cached = await store.read(id, scope: key);
      if (cached == null) return null;
      return DocumentDetail(
        cached.doc,
        null,
        null,
        false,
        capabilities,
        const [],
        null,
        lastRefreshedAt: cached.cachedAt,
        staleSince: clock(),
      );
    } catch (e, st) {
      FlowErrorLog.swallowed('document:offlineCacheRead', e, st);
      return null;
    }
  }
}
