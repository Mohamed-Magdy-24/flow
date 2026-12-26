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
  group('Arabic numerals', () {
    test('Arabic-Indic and Eastern digits read as the number they are', () {
      expect(parseLocalizedNumber('١٢٣٤'), 1234);
      expect(parseLocalizedNumber('۱۲۳۴'), 1234);
      expect(normalizeNumerals('١٬٢٣٤٫٥٠'), '1234.50');
      expect(parseLocalizedNumber('٤٢٫٥'), 42.5);
      expect(parseLocalizedNumber('abc'), isNull);
      expect(parseLocalizedNumber('12a'), isNull);
    });
  });
}
