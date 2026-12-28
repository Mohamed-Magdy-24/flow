import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_definition_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_user_dto.dart';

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

  factory DocTypeSummaryDto.fromDefinition(DocTypeDefinitionDto type) =>
      DocTypeSummaryDto(
        id: type.id,
        code: type.code,
        nameEn: type.nameEn,
        nameAr: type.nameAr,
        enabled: type.enabled,
        stepsCount: type.stepsCount,
        fieldsCount: type.fieldsCount,
        inFlight: type.inFlightCount,
      );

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

  factory DocTypePersonDto.fromUser(SettingsUserDto user) =>
      DocTypePersonDto(id: user.id, fullName: user.fullName);

  final String id;
  final String fullName;
}

/// One choice in an editor dropdown: the wire value and its printed label.
class EditorOptionDto {
  const EditorOptionDto(this.value, this.label);

  final String value;
  final String label;
}
