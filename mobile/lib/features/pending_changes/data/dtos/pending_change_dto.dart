import 'dart:convert';

import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/pending_changes/domain/entities/pending_change.dart';

/// Parses the privilege-change wire shape into named DTOs. Screens and cubits
/// never read the raw payload.
abstract final class PendingChangeDto {
  static String valueText(Object? value) {
    if (value == null || value == '') return '—';
    if (value is String || value is num || value is bool) return '$value';
    if (value is List) {
      return value.isEmpty ? '—' : value.map(valueText).join(', ');
    }
    return jsonEncode(value);
  }

  static List<PendingDiffEntry> diff(PayloadDto payload) => [
    for (final entry in payload.list('diff'))
      PendingDiffEntry(
        path: entry.stringOr('path'),
        before: valueText(entry.value('before')),
        after: valueText(entry.value('after')),
        direction: PendingDiffDirection.parse(entry.stringOr('direction')),
        reason: entry.stringOr('reason'),
      ),
  ];

  static PendingChange fromPayload(PayloadDto payload) => PendingChange(
    id: payload.stringOr('id'),
    kind: PendingChangeKind.parse(payload.stringOr('kind')),
    operation: payload.stringOr('operation'),
    status: PendingChangeStatus.parse(payload.stringOr('status')),
    makerId: payload.stringOr('makerId'),
    makerName: payload.stringOr('makerName'),
    checkerName: payload.stringOr('checkerName'),
    classification: payload.stringOr('classification'),
    selfBenefit: payload.boolean('selfBenefit'),
    lockoutRisk: payload.boolean('lockoutRisk'),
    reasons: payload.strings('reasons'),
    diff: diff(payload),
    decisionNote: payload.stringOr('decisionNote'),
    createdAt: payload.stringOr('createdAt'),
  );

  static PendingChangeQueue queue(PayloadDto payload) => PendingChangeQueue(
    items: [for (final item in payload.list('items')) fromPayload(item)],
    pending: payload.integer('pending') ?? 0,
  );

  /// The pending outcome of a write, or null when the write applied at once.
  static PendingOutcome? outcome(PayloadDto payload) {
    final id = payload.string('privilegeChangeRequestId');
    if (payload.string('status') != 'pending' || id == null || id.isEmpty) {
      return null;
    }
    return PendingOutcome(requestId: id, diff: diff(payload));
  }
}
