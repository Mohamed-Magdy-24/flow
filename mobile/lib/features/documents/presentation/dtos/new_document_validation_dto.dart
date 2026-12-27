import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/numerals.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_form_dto.dart';

/// The form checked where the person can see it: every refusal lands
/// under its own field. Numbers typed with Arabic digits are read as
/// the number they are.
class NewDocumentValidationDto {
  const NewDocumentValidationDto(this.errors);

  factory NewDocumentValidationDto.check({
    required DocumentTypeDto type,
    required String summary,
    required String amountText,
    required String currencyText,
    required Map<String, String> values,
  }) {
    final errors = <String, String>{};
    final trimmedSummary = summary.trim();
    if (trimmedSummary.isEmpty) {
      errors['summary'] = 'errors.field.required';
    } else if (trimmedSummary.length < 3) {
      errors['summary'] = 'errors.field.invalid';
    }
    final amount = normalizeNumerals(amountText.trim());
    if (amount.isEmpty) {
      if (type.amountRequired) errors['amount'] = 'errors.field.required';
    } else if (!RegExp(r'^\d{1,16}(\.\d{1,2})?$').hasMatch(amount)) {
      errors['amount'] = 'errors.field.invalid';
    }
    if (amount.isNotEmpty &&
        !RegExp(r'^[A-Za-z]{3}$').hasMatch(currencyText.trim())) {
      errors['currency'] = 'errors.field.invalid';
    }
    for (final field in type.fields) {
      final raw = (values[field.key] ?? '').trim();
      if (raw.isEmpty) {
        if (field.required) errors[field.key] = 'errors.field.required';
      } else if (field.type == NewDocumentFieldType.number &&
          parseLocalizedNumber(raw) == null) {
        errors[field.key] = 'errors.field.invalid';
      }
    }
    return NewDocumentValidationDto(errors);
  }

  /// Field key to refusal key, in the order they are shown.
  final Map<String, String> errors;

  bool get isValid => errors.isEmpty;
  String? get firstField => errors.isEmpty ? null : errors.keys.first;
}

/// The refusal printed under one field: the local check first, then
/// the server's per-field reason.
String? newDocumentErrorLabel(
  String key, {
  required Map<String, String> localErrors,
  required Map<String, String> serverFieldErrors,
  required Strings t,
}) {
  final local = localErrors[key];
  if (local != null) return t(local);
  final reason = serverFieldErrors[key];
  if (reason == null) return null;
  final sentence = t('errors.field.$reason');
  return sentence == 'errors.field.$reason'
      ? t('errors.field.invalid')
      : sentence;
}
