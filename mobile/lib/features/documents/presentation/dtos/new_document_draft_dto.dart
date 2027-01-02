import 'package:flow_mobile/core/domain/payload_dto.dart';

/// The form's field values as the server takes them, by field key:
/// trimmed, blanks left out, number fields as numbers when they read
/// as one and as the typed text when they do not.
class NewDocumentFieldValuesDto {
  const NewDocumentFieldValuesDto(this.values);

  const NewDocumentFieldValuesDto.empty() : values = const {};

  final Map<String, Object?> values;

  Object? valueOf(String key) => values[key];
  bool hasValue(String key) => values.containsKey(key);
  num? numberOf(String key) {
    final value = values[key];
    return value is num ? value : num.tryParse('${value ?? ''}');
  }

  String? stringOf(String key) => values[key]?.toString();
}

/// What the form sends. The server decides what is valid; the form
/// only collects it.
class DocumentDraft {
  const DocumentDraft({
    required this.typeCode,
    required this.siteId,
    this.onBehalfOfId,
    required this.summary,
    this.amount,
    this.currency,
    required this.payload,
    this.custody = false,
  });

  final String typeCode;
  final String siteId;
  final String? onBehalfOfId;
  final String summary;
  final String? amount;
  final String? currency;
  final NewDocumentFieldValuesDto payload;

  /// His 17.7: custody on a person rather than a charge on the department budget.
  final bool custody;

  /// The body the create endpoint takes, exactly as sent before.
  Map<String, Object?> toJson() => {
    'typeCode': typeCode,
    'siteId': siteId,
    if (onBehalfOfId != null) 'onBehalfOfId': onBehalfOfId,
    'summary': summary,
    'amount': amount,
    'currency': currency,
    'payload': payload.values,
    if (custody) 'custody': true,
  };
}

/// A draft the server created: its identity and the version a submit
/// is taken against. Either stays absent when the answer left it
/// out; the caller decides what that means, nothing is invented.
class CreatedDocumentDto {
  const CreatedDocumentDto({required this.id, required this.version});

  factory CreatedDocumentDto.fromPayload(PayloadDto created) =>
      CreatedDocumentDto(
        id: created.string('id'),
        version: created.value('version'),
      );

  final String? id;
  final Object? version;
}
