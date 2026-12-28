import 'package:flow_mobile/core/domain/payload_dto.dart';

/// Result shapes for the mobile tools screens (#55 email-to-paper, #51 demo
/// data). The server decides everything — sender match, type, attachment
/// policy, who may manage demo drafts — these only read its answer honestly,
/// including a replayed email and refused attachment files.

class EmailPaperResult {
  const EmailPaperResult({
    required this.replayed,
    required this.storedAttachments,
    required this.refusedAttachments,
  });

  /// The same email was already turned into a paper; nothing was duplicated.
  final bool replayed;
  final int storedAttachments;
  final int refusedAttachments;

  factory EmailPaperResult.fromDto(PayloadDto dto) {
    var stored = 0;
    var refused = 0;
    for (final file in dto.list('attachments')) {
      if (file.value('stored') == true) {
        stored += 1;
      } else {
        refused += 1;
      }
    }
    return EmailPaperResult(
      replayed: dto.value('replayed') == true,
      storedAttachments: stored,
      refusedAttachments: refused,
    );
  }
}

/// Demo drafts (#51): the count and demo-location state the server
/// reports, and what a create/remove
/// action actually did (types skipped for required fields are named, never
/// filled with invented values).
class DemoDataResult {
  const DemoDataResult({
    required this.demoDrafts,
    this.created = const [],
    this.skipped = const [],
    this.removed,
    this.tenantActive = false,
  });

  final int demoDrafts;
  final List<String> created;
  final List<String> skipped;
  final int? removed;

  /// Whether the demo location (#51) is on; demo drafts land there.
  final bool tenantActive;

  factory DemoDataResult.fromStatus(PayloadDto dto) => DemoDataResult(
    demoDrafts: dto.integer('demoDrafts') ?? 0,
    tenantActive: dto.dto('demoTenant').boolean('active'),
  );

  factory DemoDataResult.fromAction(
    PayloadDto dto, {
    required int knownDrafts,
  }) {
    final removed = dto.integer('removed');
    final created = dto.strings('created');
    return DemoDataResult(
      demoDrafts: removed != null
          ? (knownDrafts - removed).clamp(0, knownDrafts)
          : knownDrafts + created.length,
      created: created,
      skipped: [
        for (final entry in dto.list('skipped'))
          if (entry.string('typeCode') != null) entry.string('typeCode')!,
      ],
      removed: removed,
    );
  }
}

/// Mailbox poller health (#55), as the server reports it to integration
/// administrators: configured/enabled, last check, last error category and
/// counts. It never carries the host, user or password — the server does
/// not send them.
class ImapStatus {
  const ImapStatus({
    required this.configured,
    required this.enabled,
    required this.missing,
    required this.pollSeconds,
    this.lastPollAt,
    this.lastErrorCategory,
    this.created = 0,
    this.replayed = 0,
    this.failed = 0,
    this.hasLastResult = false,
  });

  final bool configured;
  final bool enabled;

  /// Environment field names the operator still has to set.
  final List<String> missing;
  final int pollSeconds;
  final String? lastPollAt;

  /// A category key (`auth`, `sender_unknown`, ...), never server text.
  final String? lastErrorCategory;
  final int created;
  final int replayed;
  final int failed;
  final bool hasLastResult;

  factory ImapStatus.fromDto(PayloadDto dto) {
    final last = dto.childOrNull('lastResult');
    return ImapStatus(
      configured: dto.boolean('configured'),
      enabled: dto.boolean('enabled'),
      missing: dto.strings('missing'),
      pollSeconds: dto.integer('pollSeconds') ?? 60,
      lastPollAt: dto.text('lastPollAt'),
      lastErrorCategory: dto.text('lastErrorCategory'),
      created: last?.integer('created') ?? 0,
      replayed: last?.integer('replayed') ?? 0,
      failed: last?.integer('failed') ?? 0,
      hasLastResult: last != null,
    );
  }
}
