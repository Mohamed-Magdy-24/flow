import 'dart:async';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_actions_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_attachment_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_links_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_record_dto.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';

DocumentRecordDto _doc() => DocumentRecordDto.fromPayload(
  const PayloadDto({
    'id': 'd1',
    'status': 'IN_REVIEW',
    'currentStep': 2,
    'actions': {'approve': true, 'return': true, 'receive': true},
    'quorum': {'required': 3, 'approved': 1},
  }),
);

class _Docs implements DocumentRepository {
  Completer<void>? approveGate;
  Object? approveFailure;

  @override
  Future<DocumentRecordDto> get(String id) async => _doc();

  @override
  Future<void> approve(
    String id,
    Object? version, {
    String? signature,
    String? idempotencyKey,
  }) async {
    await approveGate?.future;
    final failure = approveFailure;
    if (failure != null) throw failure;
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
  @override
  Future<MeAccount> me() async => MeAccount.fromPayload(
    const PayloadDto({'effective': <String, dynamic>{}}),
  );

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  test('approve shows at once and rolls back whole on refusal (#27)', () async {
    final docs = _Docs()..approveGate = Completer<void>();
    final cubit = DocumentCubit(
      docs,
      _Profile(),
      NoticeCubit(),
      'd1',
      pollInterval: const Duration(hours: 1),
      isForeground: () => true,
    );
    addTearDown(cubit.close);
    await cubit.stream.firstWhere((s) => s is ResourceLoaded<DocumentDetail>);

    final deciding = cubit.approve(7);
    // Before the server answers: buttons gone, quorum vote counted, the
    // stage itself not guessed.
    var detail = (cubit.state as ResourceLoaded<DocumentDetail>).data;
    expect(detail.doc.actions.approve, isFalse);
    expect(detail.doc.quorum.approved, 2);
    expect(detail.doc.status, 'IN_REVIEW');
    expect(detail.doc.currentStep, 2);

    docs.approveFailure = Exception('refused');
    docs.approveGate!.complete();
    await deciding;
    // Rolled back, then re-read from the server (the truth either way).
    detail = (cubit.state as ResourceLoaded<DocumentDetail>).data;
    expect(detail.doc.actions.approve, isTrue);
    expect(detail.doc.quorum.approved, 1);
  });

  test('return names its deterministic status optimistically', () {
    final detail = DocumentDetail(
      _doc(),
      null,
      null,
      false,
      const DocumentCapabilitiesDto(),
      const [],
      null,
    );
    final next = detail.optimistic('return', to: 'accounts_admin');
    expect(next.doc.status, 'RETURNED_TO_ADMIN');
    expect(next.doc.currentStep, isNull);
    expect(detail.doc.status, 'IN_REVIEW');
  });
}
