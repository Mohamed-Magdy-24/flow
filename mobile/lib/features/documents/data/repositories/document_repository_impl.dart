import 'dart:convert';

import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/signature_image.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_attachment_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_header_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_links_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_record_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_trail_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_draft_dto.dart';
import 'package:flow_mobile/core/network/api_client.dart';

class DocumentRepositoryImpl implements DocumentRepository {
  const DocumentRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  String get offlineCacheScope => '${_api.baseUrl}|${_api.activeSite ?? 'all'}';

  @override
  Future<DocumentRecordDto> get(String id) async =>
      DocumentRecordDto.fromPayload(await _api.getDto(ApiPaths.document(id)));

  @override
  Future<PaperCustodyDto?> paper(String id) async {
    try {
      return PaperCustodyDto.fromPayload(
        await _api.getDto(ApiPaths.trackingPaper(id)),
      );
    } on ApiException {
      return null;
    }
  }

  @override
  Future<List<DocumentTrailEntryDto>?> trail(String id) async {
    try {
      return (await _api.getDto(ApiPaths.trackingTrail(id)))
          .list('events')
          .map(DocumentTrailEntryDto.fromPayload)
          .toList();
    } on ApiException {
      return null;
    }
  }

  @override
  Future<void> approve(
    String id,
    Object? version, {
    String? signature,
    String? idempotencyKey,
  }) async {
    if (signature != null) await setMySignature(signature);
    await _api.post(ApiPaths.documentAction(id, 'approve'), {
      'version': version,
    }, idempotencyKey: idempotencyKey);
  }

  @override
  Future<void> setMySignature(String signature) {
    // Stored signatures are PNG only: drawn, or extracted from a photo on
    // the device. A JPEG here is a raw photograph, which is never stored.
    if (signatureMimeOf(base64Decode(signature)) != 'image/png') {
      throw StateError('A stored signature must be an extracted PNG');
    }
    return _api.put(ApiPaths.mySignature, {
      'mime': 'image/png',
      'data': signature,
    });
  }

  @override
  Future<void> forward(String id, String userId) =>
      _api.post(ApiPaths.documentAction(id, 'forward'), {'userId': userId});

  @override
  Future<void> reassign(String id, Object? version, String userId) => _api.post(
    ApiPaths.documentAction(id, 'reassign'),
    {'version': version, 'userId': userId},
  );

  @override
  Future<void> deleteDraft(String id, Object? version) =>
      _api.delete(ApiPaths.documentDelete(id, version));

  @override
  Future<void> breakGlass(String id, String reason) async {
    await _api.postDto(ApiPaths.documentAction(id, 'break-glass'), {
      'reason': reason,
    });
  }

  @override
  Future<void> transfer(String id, String userId) =>
      _api.post(ApiPaths.trackingAction(id, 'transfer'), {'userId': userId});

  @override
  Future<int> remind(String id) async =>
      (await _api.postDto(
        ApiPaths.trackingAction(id, 'remind'),
        {},
      )).integer('sent') ??
      0;

  @override
  Future<void> savePaper(String id, {String? holder, String? location}) =>
      _api.put(ApiPaths.trackingPaper(id), {
        'holder': holder,
        'location': location,
      });

  @override
  Future<List<int>> attachmentsZip(String id) =>
      _api.download(ApiPaths.attachmentsZip(id));

  @override
  Future<List<DocumentAttachmentDto>> attachments(String id) async =>
      (await _api.getDto(ApiPaths.documentAttachments(id)))
          .list('items')
          .map(DocumentAttachmentDto.fromPayload)
          .toList();

  @override
  Future<void> uploadAttachment(
    String id,
    String fileName,
    List<int> bytes, {
    String? slotKey,
  }) => _api.uploadDto(
    '${ApiPaths.documentAttachments(id)}${slotKey == null ? '' : '?slot=${Uri.encodeQueryComponent(slotKey)}'}',
    fileName,
    bytes,
  );

  @override
  Future<List<int>> attachmentBytes(String fileId) =>
      _api.download(ApiPaths.attachmentDownload(fileId));

  @override
  Future<List<int>> pdfFormBytes(String id, String mode) =>
      _api.download(ApiPaths.documentPdfForm(id, mode));

  @override
  Future<DocumentLinksDto> links(String id) async =>
      DocumentLinksDto.fromPayload(
        await _api.getDto(ApiPaths.documentLinks(id)),
      );

  @override
  Future<List<int>> signatureBytes(String id, int stepNo, int revision) =>
      _api.download(ApiPaths.documentSignature(id, stepNo, revision));

  @override
  Future<void> returnDocument(
    String id,
    Object? version,
    String comment,
    String to, {
    String? idempotencyKey,
  }) => _api.post(ApiPaths.documentAction(id, 'return'), {
    'version': version,
    'comment': comment,
    'to': to,
  }, idempotencyKey: idempotencyKey);

  @override
  Future<CreatedDocumentDto> create(
    DocumentDraft draft, {
    String? idempotencyKey,
  }) async => CreatedDocumentDto.fromPayload(
    await _api.postDto(
      ApiPaths.documents,
      draft.toJson(),
      idempotencyKey: idempotencyKey,
    ),
  );

  @override
  Future<void> submit(String id, Object? version, {String? idempotencyKey}) =>
      _api.post(ApiPaths.documentSubmit(id), {
        'version': version,
      }, idempotencyKey: idempotencyKey);
}
