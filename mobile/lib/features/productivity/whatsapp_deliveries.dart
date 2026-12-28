import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/format.dart';

/// What Meta last reported for one message sent as the company number
/// (#63), the same union the server records from its signed webhook.
enum WhatsAppDeliveryStatus {
  sent('sent'),
  delivered('delivered'),
  read('read'),
  failed('failed');

  const WhatsAppDeliveryStatus(this.wire);
  final String wire;

  static WhatsAppDeliveryStatus? fromWire(String? wire) {
    for (final status in values) {
      if (status.wire == wire) return status;
    }
    return null;
  }

  String label(Strings t) => t('whatsappDelivery.$wire');

  /// The web badge tones: failed danger, sent still waiting warning,
  /// delivered/read success. Existing tokens only, nothing recoloured.
  Tone get tone => switch (this) {
    WhatsAppDeliveryStatus.failed => Tone.danger,
    WhatsAppDeliveryStatus.sent => Tone.warning,
    WhatsAppDeliveryStatus.delivered ||
    WhatsAppDeliveryStatus.read => Tone.success,
  };
}

/// One recent WhatsApp delivery as the server lists it for announcement
/// senders. The recipient arrives masked (last four digits) and stays
/// that way; the full number never reaches the phone.
class WhatsAppDelivery {
  const WhatsAppDelivery({
    required this.id,
    required this.status,
    required this.recipientMasked,
    required this.updatedAt,
    this.senderName,
    this.errorCode,
  });

  final String id;
  final WhatsAppDeliveryStatus status;
  final String recipientMasked;
  final String updatedAt;
  final String? senderName;

  /// Meta's error code on a failed delivery, as sent.
  final String? errorCode;

  /// Rows the server named outside the status union are dropped rather
  /// than drawn with an invented label.
  static WhatsAppDelivery? fromDto(PayloadDto dto) {
    final status = WhatsAppDeliveryStatus.fromWire(dto.string('status'));
    if (status == null) return null;
    return WhatsAppDelivery(
      id: dto.string('id') ?? '',
      status: status,
      recipientMasked: dto.string('recipientMasked') ?? '',
      updatedAt: dto.string('updatedAt') ?? '',
      senderName: dto.text('senderName'),
      errorCode: dto.text('errorCode'),
    );
  }

  static List<WhatsAppDelivery> listFromDto(PayloadDto dto) => [
    for (final row in dto.list('items')) ?fromDto(row),
  ];

  /// The row's detail line: masked recipient, when Meta last reported,
  /// who sent it, and the Meta error code when it failed.
  String detailLine(Strings t) => [
    recipientMasked,
    formatTimestamp(updatedAt, isAr: t.isAr),
    ?senderName,
    if (errorCode case final code?)
      t('whatsappDeliveryError').replaceAll('{code}', code),
  ].where((part) => part.isNotEmpty).join(' — ');
}
