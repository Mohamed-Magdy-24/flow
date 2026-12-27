import 'package:flow_mobile/core/domain/payload_dto.dart';

/// The actions the server allows on this paper, parsed once. A flag the
/// server left out reads as not allowed, exactly as before.
class DocumentActionsDto {
  const DocumentActionsDto({
    this.forward = false,
    this.reassign = false,
    this.delete = false,
    this.transfer = false,
    this.returnDocument = false,
    this.approve = false,
  });

  factory DocumentActionsDto.fromDocument(PayloadDto doc) {
    final actions = doc.dto('actions');
    return DocumentActionsDto(
      forward: actions.boolean('forward'),
      reassign: actions.boolean('reassign'),
      delete: actions.boolean('delete'),
      transfer: actions.boolean('transfer'),
      returnDocument: actions.boolean('return'),
      approve: actions.boolean('approve'),
    );
  }

  final bool forward;
  final bool reassign;
  final bool delete;
  final bool transfer;
  final bool returnDocument;
  final bool approve;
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
  });

  factory DocumentCapabilitiesDto.fromPayload(PayloadDto eff) =>
      DocumentCapabilitiesDto(
        forward: eff.boolean('documents.forward'),
        downloadBulk: eff.boolean('files.downloadBulk'),
        download: eff.boolean('files.download'),
        upload: eff.boolean('files.upload'),
        transfer: eff.boolean('tracking.transfer'),
        reminders: eff.boolean('tracking.reminders'),
        breakGlass: eff.boolean('security.breakGlass'),
      );

  final bool forward;
  final bool downloadBulk;
  final bool download;
  final bool upload;
  final bool transfer;
  final bool reminders;
  final bool breakGlass;

  bool get canDownloadAll => downloadBulk && download;
}
