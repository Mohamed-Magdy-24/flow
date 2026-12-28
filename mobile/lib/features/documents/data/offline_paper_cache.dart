import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_record_dto.dart';

/// Offline reading (#57): the most recent papers a person opened are
/// kept on the device in secure storage, so a paper already read opens
/// again with no connection — under the stale banner, naming when the
/// copy was read, never pretending to be current.
///
/// Scope and safety:
/// - Entries are keyed by a caller-supplied scope (server + active
///   site), so a copy read in one location/server is never served in
///   another.
/// - The whole cache is cleared on sign-out (wired in the service
///   locator through the single logout funnel), so the next account on
///   the device never sees the previous account's papers.
/// - Bounded: at most [OfflinePaperCache.maxEntries] papers, newest
///   first, oversize payloads skipped, oldest evicted first.
/// - This is reading only. The offline approve/return queue is a
///   separate store and is unchanged.
class CachedPaper {
  const CachedPaper({
    required this.documentId,
    required this.scope,
    required this.cachedAt,
    required this.doc,
  });

  final String documentId;

  /// Server + active-site scope the copy was read under.
  final String scope;
  final DateTime cachedAt;
  final DocumentRecordDto doc;

  Map<String, Object?> toJson() => {
    'documentId': documentId,
    'scope': scope,
    'cachedAt': cachedAt.toIso8601String(),
    'doc': doc.toJson(),
  };

  static CachedPaper? tryFromJson(Object? raw) {
    if (raw is! Map) return null;
    final dto = PayloadDto.fromDynamic(raw);
    final id = dto.value('documentId');
    final scope = dto.value('scope');
    final cachedAt = DateTime.tryParse('${dto.value('cachedAt')}');
    if (id is! String ||
        scope is! String ||
        cachedAt == null ||
        dto.value('doc') is! Map) {
      return null;
    }
    return CachedPaper(
      documentId: id,
      scope: scope,
      cachedAt: cachedAt,
      doc: DocumentRecordDto.fromPayload(dto.dto('doc')),
    );
  }
}

abstract interface class PaperCacheStore {
  Future<List<CachedPaper>> read();
  Future<void> write(List<CachedPaper> entries);
  Future<void> clear();
}

class SecurePaperCacheStore implements PaperCacheStore {
  const SecurePaperCacheStore([this._storage = const FlutterSecureStorage()]);

  static const _key = 'flow.offline_papers.v1';
  final FlutterSecureStorage _storage;

  @override
  Future<List<CachedPaper>> read() async {
    final raw = await _storage.read(key: _key);
    if (raw == null) return const [];
    try {
      final decoded = jsonDecode(raw);
      if (decoded is! List) return const [];
      return decoded
          .map(CachedPaper.tryFromJson)
          .whereType<CachedPaper>()
          .toList();
    } on FormatException {
      return const [];
    }
  }

  @override
  Future<void> write(List<CachedPaper> entries) => _storage.write(
    key: _key,
    value: jsonEncode(entries.map((e) => e.toJson()).toList()),
  );

  @override
  Future<void> clear() => _storage.delete(key: _key);
}

class OfflinePaperCache {
  const OfflinePaperCache(this._store);

  static const maxEntries = 20;

  /// A single paper payload larger than this is not cached: secure
  /// storage is for recent reading, not an archive.
  static const maxEntryBytes = 256 * 1024;

  final PaperCacheStore _store;

  /// The cached copy of [documentId] read under exactly [scope], or
  /// null. A copy from another site/server is never served.
  Future<CachedPaper?> read(String documentId, {required String scope}) async {
    for (final entry in await _store.read()) {
      if (entry.documentId == documentId && entry.scope == scope) {
        return entry;
      }
    }
    return null;
  }

  /// Recent papers under [scope], newest first.
  Future<List<CachedPaper>> recent({required String scope}) async {
    final entries =
        (await _store.read()).where((e) => e.scope == scope).toList()
          ..sort((a, b) => b.cachedAt.compareTo(a.cachedAt));
    return entries;
  }

  /// Remembers a freshly read paper. Re-reading replaces the older
  /// copy; the cache stays within [maxEntries], oldest evicted first.
  /// Returns false when the payload is too large to cache.
  Future<bool> put({
    required String documentId,
    required String scope,
    required DocumentRecordDto doc,
    required DateTime cachedAt,
  }) async {
    final entry = CachedPaper(
      documentId: documentId,
      scope: scope,
      cachedAt: cachedAt,
      doc: doc,
    );
    if (jsonEncode(entry.toJson()).length > maxEntryBytes) return false;
    final kept =
        (await _store.read())
            .where((e) => !(e.documentId == documentId && e.scope == scope))
            .toList()
          ..sort((a, b) => b.cachedAt.compareTo(a.cachedAt));
    await _store.write([entry, ...kept.take(maxEntries - 1)]);
    return true;
  }

  /// Sign-out: nothing readable survives into the next account.
  Future<void> clear() => _store.clear();
}
