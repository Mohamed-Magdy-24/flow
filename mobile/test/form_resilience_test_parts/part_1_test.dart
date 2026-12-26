import 'dart:async';
import 'dart:convert';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/core/utils/numerals.dart';
import 'package:flow_mobile/features/documents/data/draft_autosave_store.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/views/new_document_screen.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';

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
  Future<JsonMap> me() async => {'effective': <String, dynamic>{}};
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FakeDocs implements DocumentRepository {
  JsonMap? createdBody;
  String? submitKey;
  var creates = 0;

  @override
  Future<JsonMap> create(JsonMap draft, {String? idempotencyKey}) async {
    creates++;
    createdBody = draft;
    return {'id': 'doc-1', 'version': 1};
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
  Future<JsonMap> get(String id) async => {'status': 'APPROVED'};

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
  group('timeout and retry', () {
    ApiClient client(http.Client mock, List<Duration> sleeps) => ApiClient(
      client: mock,
      storage: _Store(),
      requestTimeout: const Duration(milliseconds: 50),
      sleeper: (d) async => sleeps.add(d),
    )..baseUrl = 'https://flow.test';

    test(
      'a read that times out is retried with backoff and then answers',
      () async {
        var attempts = 0;
        final sleeps = <Duration>[];
        final mock = MockClient((req) async {
          attempts++;
          if (attempts < 3)
            await Future<void>.delayed(const Duration(milliseconds: 200));
          return http.Response(jsonEncode({'ok': true}), 200);
        });
        expect(await client(mock, sleeps).getMap('/documents'), {'ok': true});
        expect(attempts, 3);
        expect(sleeps, [
          const Duration(milliseconds: 300),
          const Duration(milliseconds: 600),
        ]);
      },
    );

    test('a keyed write is retried with the same key; an unkeyed write is not repeated', () async {
      final keys = <String?>[];
      var attempts = 0;
      final mock = MockClient((req) async {
        attempts++;
        keys.add(req.headers['idempotency-key']);
        if (attempts == 1) throw http.ClientException('dropped');
        return http.Response(jsonEncode({'id': 'doc-1'}), 201);
      });
      final api = client(mock, []);
      await api.postMap('/documents', {
        'summary': 'x',
      }, idempotencyKey: 'key-1');
      expect(keys, ['key-1', 'key-1']);

      attempts = 0;
      final failing = MockClient((req) async {
        attempts++;
        throw http.ClientException('dropped');
      });
      await expectLater(
        client(failing, []).post('/documents/doc-1/submit', {'version': 1}),
        throwsA(isA<http.ClientException>()),
      );
      expect(
        attempts,
        1,
        reason:
            'an unkeyed write may have landed; repeating it could do it twice',
      );
    });

    test('a hung sign-in times out instead of spinning forever', () async {
      final mock = MockClient((req) async {
        await Future<void>.delayed(const Duration(milliseconds: 200));
        return http.Response('{}', 200);
      });
      await expectLater(
        client(mock, []).login('https://flow.test', 'a@b.c', 'secret'),
        throwsA(isA<TimeoutException>()),
      );
    });
  });
}
