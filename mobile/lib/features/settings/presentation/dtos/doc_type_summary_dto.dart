import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';

/// One document type on the list: its code and name, whether it is enabled,
/// and the counts the card prints under the title. A count the server did
/// not send stays null and prints nothing, exactly as the raw card did.
class DocTypeSummaryDto {
  const DocTypeSummaryDto({
    required this.id,
    required this.code,
    required this.nameEn,
    required this.nameAr,
    required this.enabled,
    required this.stepsCount,
    required this.fieldsCount,
    required this.inFlight,
  });

  factory DocTypeSummaryDto.fromPayload(PayloadDto payload) {
    final steps = payload.value('steps');
    final fields = payload.dto('formSchema').value('fields');
    final inFlight = payload.value('inFlight');
    return DocTypeSummaryDto(
      id: payload.stringOr('id'),
      code: payload.stringOr('code'),
      nameEn: payload.stringOr('nameEn'),
      nameAr: payload.stringOr('nameAr'),
      enabled: payload.value('enabled') != false,
      stepsCount: steps is List ? steps.length : null,
      fieldsCount: fields is List ? fields.length : null,
      inFlight: inFlight is num && inFlight > 0 ? inFlight : null,
    );
  }

  static List<DocTypeSummaryDto> listFromPayloads(List<PayloadDto> payloads) =>
      [for (final payload in payloads) DocTypeSummaryDto.fromPayload(payload)];

  final String id;
  final String code;
  final String nameEn;
  final String nameAr;
  final bool enabled;
  final int? stepsCount;
  final int? fieldsCount;
  final num? inFlight;

  String titleFor(bool isAr) => '$code · ${isAr ? nameAr : nameEn}';

  String get enabledLabelKey =>
      enabled ? 'docadmin.enabled' : 'docadmin.disabled';

  /// "Steps: 3 · Fields: 5 · In flight: 2", with absent counts left out.
  String metaLabel(Strings strings) => [
    if (stepsCount != null) '${strings('docadmin.steps')}: $stepsCount',
    if (fieldsCount != null) '${strings('docadmin.fields')}: $fieldsCount',
    if (inFlight != null) '${strings('docadmin.inFlight')}: $inFlight',
  ].join(' · ');
}

/// A person a stage can be handed to, as the holder dropdown prints them.
class DocTypePersonDto {
  const DocTypePersonDto({required this.id, required this.fullName});

  factory DocTypePersonDto.fromPayload(PayloadDto payload) => DocTypePersonDto(
    id: payload.stringOr('id'),
    fullName: payload.stringOr('fullName'),
  );

  static List<DocTypePersonDto> listFromPayloads(List<PayloadDto> payloads) => [
    for (final payload in payloads) DocTypePersonDto.fromPayload(payload),
  ];

  final String id;
  final String fullName;
}

/// One choice in an editor dropdown: the wire value and its printed label.
class EditorOptionDto {
  const EditorOptionDto(this.value, this.label);

  final String value;
  final String label;
}
