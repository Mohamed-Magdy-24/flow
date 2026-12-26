import 'dart:async';

import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/documents/data/draft_autosave_store.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';

class _Store implements TokenStore {
  final m = <String, String>{};
  @override
  Future<String?> read(String k) async => m[k];
  @override
  Future<void> write(String k, String v) async => m[k] = v;
  @override
  Future<void> delete(String k) async => m.remove(k);
}

class _DraftStore implements DraftAutosaveStore {
  final drafts = <String?, LocalDraft>{};
  @override
  Future<LocalDraft?> read(String? ownerId) async => drafts[ownerId];
  @override
  Future<void> write(String? ownerId, LocalDraft draft) async =>
      drafts[ownerId] = draft;
  @override
  Future<void> clear(String? ownerId) async => drafts.remove(ownerId);
}

class _FakeProfile implements ProfileRepository {
  @override
  Future<PayloadDto> me() async => PayloadDto({'effective': <String, dynamic>{}});
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FakeDocs implements DocumentRepository {
  PayloadDto? createdBody;
  String? submitKey;
  var creates = 0;

  @override
  Future<PayloadDto> create(PayloadDto draft, {String? idempotencyKey}) async {
    creates++;
    createdBody = draft;
    return PayloadDto({'id': 'doc-1', 'version': 1});
  }

  @override
  Future<void> submit(
    String id,
    Object? version, {
    String? idempotencyKey,
  }) async => submitKey = idempotencyKey;

  var approves = 0;
  Completer<void>? approveGate;
  final approveKeys = <String?>[];

  @override
  Future<PayloadDto> get(String id) async => PayloadDto({'status': 'APPROVED'});

  @override
  Future<void> approve(
    String id,
    Object? version, {
    String? signature,
    String? idempotencyKey,
  }) async {
    approves++;
    approveKeys.add(idempotencyKey);
    await approveGate?.future;
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  group('autosave keeps only the non-sensitive part', () {
    test('figures and credential-named fields stay out', () {
      final fields = <PayloadDto>[
        PayloadDto({'key': 'payee', 'type': 'text'}),
        PayloadDto({'key': 'qty', 'type': 'number'}),
        PayloadDto({'key': 'ibanNumber', 'type': 'text'}),
        PayloadDto({'key': 'note', 'type': 'longtext'}),
        PayloadDto({'key': 'when', 'type': 'date'}),
      ];
      final kept = autosavableValues(fields, {
        'payee': 'Acme',
        'qty': '5',
        'ibanNumber': 'EG00',
        'note': 'hi',
        'when': '2026-12-24',
      });
      expect(kept, {'payee': 'Acme', 'note': 'hi', 'when': '2026-12-24'});
    });
  });
}
