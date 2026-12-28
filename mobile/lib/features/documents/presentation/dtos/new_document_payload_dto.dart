import 'package:flow_mobile/core/utils/numerals.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_draft_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_form_dto.dart';

/// The form values as the server takes them: trimmed, blanks left out,
/// number fields sent as numbers when they read as one (Arabic digits
/// included) and as the typed text when they do not.
NewDocumentFieldValuesDto newDocumentFieldPayload({
  required List<NewDocumentFieldDto> fields,
  required String? Function(String key) valueOf,
}) {
  final payload = <String, Object?>{};
  for (final field in fields) {
    final raw = (valueOf(field.key) ?? '').trim();
    if (raw.isEmpty) continue;
    payload[field.key] = field.type == NewDocumentFieldType.number
        ? parseLocalizedNumber(raw) ?? raw
        : raw;
  }
  return NewDocumentFieldValuesDto(payload);
}
