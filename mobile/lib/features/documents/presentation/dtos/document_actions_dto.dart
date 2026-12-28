import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';

/// The actions the server allows on this paper, parsed once. A flag the
/// server left out reads as not allowed, exactly as before — except
/// [chat], which the web shows unless the server says false
/// (`actions.chat !== false`), so a missing flag still shows it.
class DocumentActionsDto {
  const DocumentActionsDto({
    this.forward = false,
    this.reassign = false,
    this.delete = false,
    this.transfer = false,
    this.returnDocument = false,
    this.approve = false,
    this.chat = true,
  });

  factory DocumentActionsDto.fromPayload(PayloadDto actions) {
    return DocumentActionsDto(
      forward: actions.boolean('forward'),
      reassign: actions.boolean('reassign'),
      delete: actions.boolean('delete'),
      transfer: actions.boolean('transfer'),
      returnDocument: actions.boolean('return'),
      approve: actions.boolean('approve'),
      chat: !actions.hasValue('chat') || actions.boolean('chat'),
    );
  }

  final bool forward;
  final bool reassign;
  final bool delete;
  final bool transfer;
  final bool returnDocument;
  final bool approve;

  /// Whether the paper chat shows, as the web gate reads it.
  final bool chat;

  /// The copy shown while a decision is in flight: the decision
  /// buttons go, everything else stays as the server allowed it.
  DocumentActionsDto withoutDecision() => DocumentActionsDto(
    forward: forward,
    reassign: reassign,
    delete: delete,
    transfer: transfer,
    chat: chat,
  );

  Map<String, Object?> toJson() => {
    'forward': forward,
    'reassign': reassign,
    'delete': delete,
    'transfer': transfer,
    'return': returnDocument,
    'approve': approve,
    'chat': chat,
  };
}

/// The account capabilities the document page consults. The server still
/// enforces every one of them; these only decide what is shown.
class DocumentCapabilitiesDto {
  const DocumentCapabilitiesDto({
    this.forward = false,
    this.downloadBulk = false,
    this.download = false,
    this.upload = false,
    this.transfer = false,
    this.reminders = false,
    this.breakGlass = false,
    this.tracking = false,
    this.trackingPaper = false,
    this.etaInvoice = false,
    this.etaSubmit = false,
  });

  /// The readings from the typed account; [MeAccount.boolean] keeps
  /// the server's exact boolean reading.
  factory DocumentCapabilitiesDto.fromMe(MeAccount me) =>
      DocumentCapabilitiesDto(
        forward: me.boolean('documents.forward'),
        downloadBulk: me.boolean('files.downloadBulk'),
        download: me.boolean('files.download'),
        upload: me.boolean('files.upload'),
        transfer: me.boolean('tracking.transfer'),
        reminders: me.boolean('tracking.reminders'),
        breakGlass: me.boolean('security.breakGlass'),
        tracking: me.boolean('tracking'),
        trackingPaper: me.boolean('trackingPaper'),
        etaInvoice: me.boolean('documents.etaInvoice'),
        etaSubmit: me.boolean('documents.etaSubmit'),
      );

  final bool forward;
  final bool downloadBulk;
  final bool download;
  final bool upload;
  final bool transfer;
  final bool reminders;
  final bool breakGlass;

  /// Whether custody tracking may be read at all, and whether the
  /// custody card itself may be edited.
  final bool tracking;
  final bool trackingPaper;
  final bool etaInvoice;
  final bool etaSubmit;

  bool get canDownloadAll => downloadBulk && download;
}
