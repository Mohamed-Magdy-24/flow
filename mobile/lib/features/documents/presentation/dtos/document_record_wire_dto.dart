import 'package:flow_mobile/features/documents/presentation/dtos/document_record_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_record_graph_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_progress_dto.dart';

/// The wire shape of a document record again, for the offline cache:
/// re-reading it through the record factory gives an equal record.
/// Server keys the page never reads are not carried.
Map<String, Object?> documentRecordToJson(DocumentRecordDto record) => {
  'id': record.id,
  'number': record.number,
  'status': record.status,
  'summary': record.summary,
  'currentStep': record.currentStep,
  'revision': record.revision,
  'amount': record.amount,
  'currency': record.currency,
  'creatorName': record.creatorName,
  'version': record.version,
  'siteCode': record.siteCode,
  'typeCode': record.typeCode,
  'createdAt': record.createdAt,
  'signatureOnFile': record.signatureOnFile,
  'signatureRequired': record.signatureRequired,
  'where': {
    'step': record.whereStep,
    'holders': [
      for (final holder in record.whereHolders)
        {'name': holder.name, 'onBehalfOfName': holder.onBehalfOfName},
    ],
  },
  'attachmentSlots': [
    for (final slot in record.attachmentSlots)
      {
        'key': slot.key,
        'nameAr': slot.nameAr,
        'nameEn': slot.nameEn,
        'required': slot.required,
      },
  ],
  'actions': record.actions.toJson(),
  'fields': [for (final field in record.fields) field.toJson()],
  'payload': record.payloadValues,
  'statuses': [for (final status in record.statuses) status.toJson()],
  'currentStatus': {'code': record.currentStatusCode},
  'workflowSteps': [
    for (final step in record.workflowSteps) step.toJson(),
    // Rows the page could not read still count toward stage totals.
    for (var i = record.workflowSteps.length; i < record.workflowStepCount; i++)
      null,
  ],
  'steps': [for (final step in record.steps) step.toJson()],
  'pendingHolders': [
    for (final holder in record.pendingHolders) _holderJson(holder),
  ],
  'blocker': {
    'holders': record.blockerHolders == null
        ? null
        : [for (final holder in record.blockerHolders!) _holderJson(holder)],
  },
  'progress': record.progress.toJson(),
  'quorum': record.quorum.toJson(),
  'forecast': {
    'estimatedAt': record.outlook.forecastAt,
    'samples': record.outlook.forecastSamples,
  },
  'waitingReason': {
    'reason': record.outlook.waitingReason,
    'byName': record.outlook.waitingReasonBy,
  },
  'myStageAccess': {
    'view': record.outlook.stageView,
    'edit': record.outlook.stageEdit,
  },
  'cycleGraph': cycleGraphToJson(record.sentCycleGraph),
};

Map<String, Object?> _holderJson(PaperBlockerDto holder) => {
  'name': holder.name,
  'id': holder.id,
  'hasAvatar': holder.hasAvatar,
};

/// Deep equality over a record's wire shape, so two reads of the same
/// paper compare equal however they were parsed.
bool documentRecordDeepEquals(Object? a, Object? b) {
  if (a is Map && b is Map) {
    return a.length == b.length &&
        a.keys.every(
          (k) => b.containsKey(k) && documentRecordDeepEquals(a[k], b[k]),
        );
  }
  if (a is List && b is List) {
    return a.length == b.length &&
        List.generate(
          a.length,
          (i) => i,
        ).every((i) => documentRecordDeepEquals(a[i], b[i]));
  }
  return a == b;
}

int documentRecordDeepHash(Object? v) {
  if (v is Map) {
    final keys = v.keys.map((k) => k.toString()).toList()..sort();
    return Object.hashAll(
      keys.map((k) => Object.hash(k, documentRecordDeepHash(v[k]))),
    );
  }
  if (v is List) return Object.hashAll(v.map(documentRecordDeepHash));
  return v.hashCode;
}
