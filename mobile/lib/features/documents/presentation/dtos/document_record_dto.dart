import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_actions_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_attachment_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_header_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_record_graph_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_record_options_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_record_rows_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_record_wire_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_progress_dto.dart';

/// One document record, typed at the boundary: the repository hands
/// this to the cubit and the page DTOs parse their labels from it, so
/// no raw payload crosses the record/list/detail paths. A field the
/// server left out stays null or empty; nothing is invented.
class DocumentRecordDto {
  const DocumentRecordDto({
    this.id,
    this.number,
    this.status,
    this.summary,
    this.currentStep,
    this.revision,
    this.amount,
    this.currency,
    this.creatorName,
    this.version,
    this.siteCode,
    this.typeCode,
    this.createdAt,
    this.signatureOnFile = false,
    this.signatureRequired = false,
    this.whereStep,
    this.whereHolders = const [],
    this.attachmentSlots = const [],
    this.actions = const DocumentActionsDto(),
    this.fields = const [],
    this.payloadValues = const {},
    this.statuses = const [],
    this.currentStatusCode,
    this.workflowSteps = const [],
    this.workflowStepCount = 0,
    this.steps = const [],
    this.pendingHolders = const [],
    this.blockerHolders,
    this.progress = const DocumentProgressDto(),
    this.quorum = const DocumentQuorumDto(),
    this.outlook = const DocumentOutlookDto(),
    this.sentCycleGraph,
    this.custody = false,
    this.custodyHolderName,
  });

  factory DocumentRecordDto.fromPayload(PayloadDto doc) {
    final where = doc.dto('where');
    final blocker = doc.dto('blocker');
    return DocumentRecordDto(
      id: doc.value('id'),
      number: doc.value('number'),
      status: doc.string('status'),
      summary: doc.string('summary'),
      currentStep: doc.integer('currentStep'),
      revision: doc.integer('revision'),
      amount: doc.value('amount'),
      currency: doc.value('currency'),
      creatorName: doc.value('creatorName'),
      version: doc.value('version'),
      siteCode: doc.string('siteCode'),
      typeCode: doc.string('typeCode'),
      createdAt: doc.value('createdAt'),
      signatureOnFile: doc.boolean('signatureOnFile'),
      signatureRequired: doc.boolean('signatureRequired'),
      whereStep: where.hasValue('step') ? where.integer('step') : null,
      whereHolders: where
          .list('holders')
          .map(DocumentHolderDto.fromPayload)
          .toList(),
      attachmentSlots: doc
          .list('attachmentSlots')
          .map(DocumentAttachmentSlotDto.fromPayload)
          .toList(),
      actions: DocumentActionsDto.fromPayload(doc.dto('actions')),
      fields: doc
          .rows('fields')
          .map(DocumentFieldDefinitionDto.fromPayload)
          .toList(),
      payloadValues: Map<String, Object?>.fromEntries(
        doc.dto('payload').entries,
      ),
      statuses: doc
          .rows('statuses')
          .map(DocumentStatusOptionDto.fromPayload)
          .toList(),
      currentStatusCode: doc.dto('currentStatus').value('code'),
      workflowSteps: doc
          .rows('workflowSteps')
          .map(DocumentWorkflowStepDto.fromPayload)
          .toList(),
      workflowStepCount: doc.list('workflowSteps').length,
      steps: doc.rows('steps').map(DocumentStepDto.fromPayload).toList(),
      pendingHolders: doc
          .list('pendingHolders')
          .map(PaperBlockerDto.fromPayload)
          .toList(),
      blockerHolders: blocker.hasValue('holders')
          ? blocker.list('holders').map(PaperBlockerDto.fromPayload).toList()
          : null,
      progress: DocumentProgressDto.fromPayload(doc.dto('progress')),
      quorum: DocumentQuorumDto.fromPayload(doc.dto('quorum')),
      outlook: DocumentOutlookDto.fromDocument(doc),
      sentCycleGraph: sentCycleGraphFromPayload(doc.value('cycleGraph')),
      // His 17.7: what pays for the paper, chosen when it was uploaded.
      custody: doc.boolean('custody'), custodyHolderName: doc.string('custodyHolderName'),
    );
  }

  /// Identity and header facts as sent; [version] is acted against.
  final Object? id, number, amount, currency, creatorName, version;
  final Object? createdAt, currentStatusCode;
  final String? status, summary, siteCode, typeCode;
  final int? currentStep, revision, whereStep;
  final bool signatureOnFile, signatureRequired, custody;
  final String? custodyHolderName;
  final List<DocumentHolderDto> whereHolders;
  final List<DocumentAttachmentSlotDto> attachmentSlots;
  final DocumentActionsDto actions;
  final List<DocumentFieldDefinitionDto> fields;

  final Map<String, Object?> payloadValues;
  final List<DocumentStatusOptionDto> statuses;
  final List<DocumentWorkflowStepDto> workflowSteps;

  /// Rows sent, unreadable ones included: stage totals count them.
  final int workflowStepCount;
  final List<DocumentStepDto> steps;
  final List<PaperBlockerDto> pendingHolders;

  /// Null when no blocker holders were sent; pending holders stand in.
  final List<PaperBlockerDto>? blockerHolders;
  final DocumentProgressDto progress;
  final DocumentQuorumDto quorum;
  final DocumentOutlookDto outlook;

  /// The server's saved canvas, when sent; else synthesised.
  final CycleGraphData? sentCycleGraph;

  bool get isInReview => status == 'IN_REVIEW';

  /// The optimistic decision copy; only guaranteed facts are patched.
  DocumentRecordDto copyWith({
    DocumentActionsDto? actions,
    DocumentQuorumDto? quorum,
    String? status,
    bool clearCurrentStep = false,
  }) => DocumentRecordDto(
    id: id,
    number: number,
    status: status ?? this.status,
    summary: summary,
    currentStep: clearCurrentStep ? null : currentStep,
    revision: revision,
    amount: amount,
    currency: currency,
    creatorName: creatorName,
    version: version,
    siteCode: siteCode,
    typeCode: typeCode,
    createdAt: createdAt,
    signatureOnFile: signatureOnFile,
    signatureRequired: signatureRequired,
    whereStep: whereStep,
    whereHolders: whereHolders,
    attachmentSlots: attachmentSlots,
    actions: actions ?? this.actions,
    fields: fields,
    payloadValues: payloadValues,
    statuses: statuses,
    currentStatusCode: currentStatusCode,
    workflowSteps: workflowSteps,
    workflowStepCount: workflowStepCount,
    steps: steps,
    pendingHolders: pendingHolders,
    blockerHolders: blockerHolders,
    progress: progress,
    quorum: quorum ?? this.quorum,
    outlook: outlook,
    sentCycleGraph: sentCycleGraph,
  );

  /// The wire shape again, for the offline cache.
  Map<String, Object?> toJson() => documentRecordToJson(this);

  @override
  bool operator ==(Object other) =>
      other is DocumentRecordDto &&
      documentRecordDeepEquals(toJson(), other.toJson());

  @override
  int get hashCode => documentRecordDeepHash(toJson());
}
