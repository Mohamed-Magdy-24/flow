import 'dart:convert';

import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/utils/idempotency.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/new_document_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_draft_dto.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

class _Store implements TokenStore {
  final m = <String, String>{};
  @override
  Future<String?> read(String k) async => m[k];
  @override
  Future<void> write(String k, String v) async => m[k] = v;
  @override
  Future<void> delete(String k) async => m.remove(k);
}

/// Records the key each create carried; fails the first attempt so the
/// caller has to retry, which is the case the key exists for.
class _FakeDocs implements DocumentRepository {
  final keys = <String?>[];
  var attempts = 0;

  @override
  Future<CreatedDocumentDto> create(
    DocumentDraft draft, {
    String? idempotencyKey,
  }) async {
    keys.add(idempotencyKey);
    attempts++;
    if (attempts == 1) throw Exception('answer lost');
    return const CreatedDocumentDto(id: 'doc-1', version: 1);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  test('postDto sends the idempotency key header when one is provided, and only then', () async {
    final seen = <String?>[];
    final mock = MockClient((req) async {
      seen.add(req.headers['idempotency-key']);
      return http.Response(jsonEncode({'id': 'doc-1'}), 201);
    });
    final api = ApiClient(client: mock, storage: _Store())
      ..baseUrl = 'https://flow.test';
    await api.postDto('/documents', {
      'summary': 'x',
    }, idempotencyKey: 'key-123');
    await api.postDto('/documents', {'summary': 'x'});
    expect(seen, ['key-123', null]);
  });

  test('a retry of the same body reuses the key, and an edited body mints a fresh one', () async {
    final docs = _FakeDocs();
    final cubit = NewDocumentCubit(docs);
    final draft = DocumentDraft(
      typeCode: 'CDV',
      siteId: 's1',
      summary: 'Paper',
      payload: const NewDocumentFieldValuesDto.empty(),
    );
    expect(await cubit.save(draft, submit: false), isNull); // first answer lost
    final saved = await cubit.save(draft, submit: false); // retry, same body
    expect(saved?.draftId, 'doc-1');
    expect(docs.keys[0], isNotNull);
    expect(docs.keys[1], docs.keys[0]);

    final edited = DocumentDraft(
      typeCode: 'CDV',
      siteId: 's1',
      summary: 'Paper, corrected',
      payload: const NewDocumentFieldValuesDto.empty(),
    );
    await cubit.save(edited, submit: false);
    expect(docs.keys[2], isNot(docs.keys[0]));
    await cubit.close();
  });

  test('minted keys are distinct and UUID-shaped', () {
    final a = newIdempotencyKey();
    final b = newIdempotencyKey();
    expect(a, isNot(b));
    expect(
      a,
      matches(
        RegExp(
          r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',
        ),
      ),
    );
  });
}
