import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_notification_dto.dart';

/// One row of a shell list, parsed once for the list it sits in: a
/// document, a notification or a conversation. A document or
/// conversation row the server sent without what it needs to open
/// keeps its place in the list with that piece absent, exactly as it
/// rendered before, instead of vanishing or crashing the list.
class ShellListItemDto {
  const ShellListItemDto({
    required this.id,
    required this.version,
    this.document,
    this.notification,
    this.conversation,
  });

  factory ShellListItemDto.fromPayload(ShellView view, PayloadDto row) =>
      ShellListItemDto(
        id: row.stringOr('id'),
        version: row.integer('version'),
        document: switch (view) {
          ShellView.messages || ShellView.notifications => null,
          _ => ShellDocumentDto.fromPayload(row),
        },
        notification: view == ShellView.notifications
            ? ShellNotificationDto.fromPayload(row)
            : null,
        conversation: view == ShellView.messages
            ? ShellConversationDto.fromPayload(row)
            : null,
      );

  /// The row's identity as sent, even when the row itself cannot open:
  /// the bulk-approve ticks are keyed by it.
  final String id;

  /// The version a bulk approval is taken against, as sent.
  final int? version;
  final ShellDocumentDto? document;
  final ShellNotificationDto? notification;
  final ShellConversationDto? conversation;

  bool get unread => notification?.unread ?? false;
}

/// One paper ticked for a bulk approval: its identity and the version
/// the approval is taken against.
class BulkApproveSelectionDto {
  const BulkApproveSelectionDto({required this.id, required this.version});

  factory BulkApproveSelectionDto.fromItem(ShellListItemDto item) =>
      BulkApproveSelectionDto(id: item.id, version: item.version);

  final String id;
  final int? version;
}

/// What a bulk approval did, parsed once at the repository boundary:
/// how many of the ticked papers actually went through. The server
/// validates each paper on its own, so a refusal is a count, not a
/// failure of the whole call.
class BulkApproveResultDto {
  const BulkApproveResultDto({required this.approved});

  factory BulkApproveResultDto.fromPayload(PayloadDto result) =>
      BulkApproveResultDto(
        approved: result
            .list('results')
            .where((item) => item.boolean('ok'))
            .length,
      );

  final int approved;
}
