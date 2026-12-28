import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'package:flow_mobile/core/domain/payload_dto.dart';

/// Offline approve/return queue: a decision made with no connection is kept
/// on the device (secure storage) and sent, oldest first, when the network
/// returns. Each entry carries its own idempotency key and the paper version
/// it was decided against, so a replay can never double-approve and a paper
/// that moved on meanwhile is reported instead of forced.
enum QueuedAction { approve, returnPaper }

class QueuedDecision {
  const QueuedDecision({
    required this.idempotencyKey,
    required this.documentId,
    required this.action,
    required this.version,
    required this.queuedAt,
    this.comment,
    this.attempts = 0,
  });

  final String idempotencyKey;
  final String documentId;
  final QueuedAction action;
  final int version;
  final String? comment;
  final DateTime queuedAt;
  final int attempts;

  QueuedDecision retried() => QueuedDecision(
    idempotencyKey: idempotencyKey,
    documentId: documentId,
    action: action,
    version: version,
    comment: comment,
    queuedAt: queuedAt,
    attempts: attempts + 1,
  );

  Map<String, Object?> toJson() => {
    'idempotencyKey': idempotencyKey,
    'documentId': documentId,
    'action': action.name,
    'version': version,
    'comment': comment,
    'queuedAt': queuedAt.toIso8601String(),
    'attempts': attempts,
  };

  factory QueuedDecision.fromJson(Object? raw) {
    final dto = PayloadDto.fromDynamic(raw);
    final key = dto.value('idempotencyKey');
    final documentId = dto.value('documentId');
    final version = dto.value('version');
    final queuedAt = DateTime.tryParse('${dto.value('queuedAt')}');
    if (raw is! Map ||
        key is! String ||
        documentId is! String ||
        version is! int ||
        queuedAt == null) {
      throw const FormatException('queued decision is incomplete');
    }
    return QueuedDecision(
      idempotencyKey: key,
      documentId: documentId,
      action: dto.value('action') == 'returnPaper'
          ? QueuedAction.returnPaper
          : QueuedAction.approve,
      version: version,
      comment: dto.value('comment') is String
          ? dto.value('comment') as String
          : null,
      queuedAt: queuedAt,
      attempts: dto.value('attempts') is int ? dto.value('attempts') as int : 0,
    );
  }

  static QueuedDecision? tryFromJson(Object? raw) {
    try {
      return QueuedDecision.fromJson(raw);
    } on FormatException {
      return null;
    }
  }
}

abstract interface class QueueStore {
  Future<List<QueuedDecision>> read();
  Future<void> write(List<QueuedDecision> entries);
}

class SecureQueueStore implements QueueStore {
  const SecureQueueStore([this._storage = const FlutterSecureStorage()]);

  static const _key = 'flow.offline_approve_queue.v1';
  final FlutterSecureStorage _storage;

  @override
  Future<List<QueuedDecision>> read() async {
    final raw = await _storage.read(key: _key);
    if (raw == null) return const [];
    try {
      final decoded = jsonDecode(raw);
      if (decoded is! List) return const [];
      return decoded
          .map(QueuedDecision.tryFromJson)
          .whereType<QueuedDecision>()
          .toList();
    } on FormatException {
      return const [];
    }
  }

  @override
  Future<void> write(List<QueuedDecision> entries) => _storage.write(
    key: _key,
    value: jsonEncode(entries.map((e) => e.toJson()).toList()),
  );
}

enum QueueSendOutcome { sent, conflict, offline }

typedef QueueSender = Future<QueueSendOutcome> Function(QueuedDecision entry);

class QueueFlushResult {
  const QueueFlushResult({
    required this.sent,
    required this.conflicted,
    required this.remaining,
  });

  final int sent;
  final List<QueuedDecision> conflicted;
  final int remaining;
}

class OfflineApproveQueue {
  OfflineApproveQueue(this._store);

  static const maxEntries = 100;
  static const maxAttempts = 10;
  final QueueStore _store;

  Future<List<QueuedDecision>> pending() => _store.read();

  /// Adds a decision; deciding the same paper again replaces the older entry.
  Future<bool> enqueue(QueuedDecision entry) async {
    final entries = await _store.read();
    final kept = entries
        .where((e) => e.documentId != entry.documentId)
        .toList();
    if (kept.length >= maxEntries) return false;
    kept.add(entry);
    await _store.write(kept);
    return true;
  }

  /// Sends oldest first. Stops at the first offline result so order is kept;
  /// a conflict (paper moved on) drops that entry and is reported to the UI.
  Future<QueueFlushResult> flush(QueueSender sender) async {
    final entries = [...await _store.read()]
      ..sort((a, b) => a.queuedAt.compareTo(b.queuedAt));
    final remaining = <QueuedDecision>[];
    final conflicted = <QueuedDecision>[];
    var sent = 0;
    var stopped = false;
    for (final entry in entries) {
      if (stopped || entry.attempts >= maxAttempts) {
        if (entry.attempts >= maxAttempts) conflicted.add(entry);
        remaining.add(entry);
        continue;
      }
      final outcome = await sender(entry);
      switch (outcome) {
        case QueueSendOutcome.sent:
          sent++;
        case QueueSendOutcome.conflict:
          conflicted.add(entry);
        case QueueSendOutcome.offline:
          stopped = true;
          remaining.add(entry.retried());
      }
    }
    final kept = remaining.where((e) => e.attempts < maxAttempts).toList();
    await _store.write(kept);
    return QueueFlushResult(
      sent: sent,
      conflicted: conflicted,
      remaining: kept.length,
    );
  }
}
