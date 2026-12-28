import 'dart:async';

import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/new_document_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_draft_dto.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('NewDocumentCubit closed during create does not emit', () async {
    final docs = _CreateDocs();
    final cubit = NewDocumentCubit(docs);
    final saving = cubit.save(
      const DocumentDraft(
        typeCode: 'CDV',
        siteId: 's1',
        summary: 'x',
        payload: NewDocumentFieldValuesDto.empty(),
      ),
      submit: false,
    );
    await cubit.close();
    docs.gate.complete(const CreatedDocumentDto(id: 'd9', version: 1));
    final outcome = await saving;
    expect(outcome?.draftId, 'd9');
  });

  test('a creation answer without an id is a failure, not a crash', () async {
    final docs = _CreateDocs()
      ..gate.complete(const CreatedDocumentDto(id: null, version: 1));
    final cubit = NewDocumentCubit(docs);
    final outcome = await cubit.save(
      const DocumentDraft(
        typeCode: 'CDV',
        siteId: 's1',
        summary: 'x',
        payload: NewDocumentFieldValuesDto.empty(),
      ),
      submit: false,
    );
    expect(outcome, isNull);
    expect(cubit.state.errorKey, isNotNull);
    await cubit.close();
  });
}

class _CreateDocs implements DocumentRepository {
  final gate = Completer<CreatedDocumentDto>();

  @override
  Future<CreatedDocumentDto> create(
    DocumentDraft draft, {
    String? idempotencyKey,
  }) => gate.future;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
