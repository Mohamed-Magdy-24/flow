import 'package:flow_mobile/core/domain/payload_dto.dart';

/// One attached file, parsed once from the payload. A field the
/// server left out stays null and its piece of the row is hidden,
/// never filled with an invented value.
class DocumentAttachmentDto {
  const DocumentAttachmentDto({
    this.id,
    this.fileName,
    this.rawFileName,
    this.byteSize,
    this.uploadedByName,
    this.slotKey,
  });

  factory DocumentAttachmentDto.fromPayload(PayloadDto attachment) =>
      DocumentAttachmentDto(
        id: attachment.value('id'),
        rawFileName: attachment.value('fileName'),
        fileName: attachment.text('fileName'),
        byteSize: attachment.integer('byteSize'),
        uploadedByName: attachment.text('uploadedByName'),
        slotKey: attachment.text('slotKey'),
      );

  /// The file's identity, handed to the download action as before.
  final Object? id;
  final String? fileName;

  /// The file name as sent, for the save dialog.
  final Object? rawFileName;
  final int? byteSize;
  final String? uploadedByName;
  final String? slotKey;
}

/// One attachment slot the document type asks for.
class DocumentAttachmentSlotDto {
  const DocumentAttachmentSlotDto({
    this.key,
    this.nameAr,
    this.nameEn,
    this.required = false,
  });

  factory DocumentAttachmentSlotDto.fromPayload(PayloadDto slot) =>
      DocumentAttachmentSlotDto(
        key: slot.text('key'),
        nameAr: slot.text('nameAr'),
        nameEn: slot.text('nameEn'),
        required: slot.boolean('required'),
      );

  final String? key;
  final String? nameAr;
  final String? nameEn;
  final bool required;

  /// The slot's name in the reader's language; null when the server
  /// sent none, so the row shows nothing rather than "null".
  String? name({required bool isAr}) => isAr ? nameAr : nameEn;
}
