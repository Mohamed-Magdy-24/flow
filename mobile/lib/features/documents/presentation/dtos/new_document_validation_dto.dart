import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/numerals.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_form_dto.dart';
import 'package:flow_mobile/features/documents/domain/entities/field_values.dart';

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
    required FieldValues values,
  }) {
    final trimmedSummary = summary.trim();
    final summaryError = trimmedSummary.isEmpty
        ? 'errors.field.required'
        : trimmedSummary.length < 3
        ? 'errors.field.invalid'
        : null;
    final amount = normalizeNumerals(amountText.trim());
    final amountError = amount.isEmpty
        ? (type.amountRequired ? 'errors.field.required' : null)
        : RegExp(r'^\d{1,16}(\.\d{1,2})?$').hasMatch(amount)
        ? null
        : 'errors.field.invalid';
    final currencyError =
        amount.isNotEmpty &&
            !RegExp(r'^[A-Za-z]{3}$').hasMatch(currencyText.trim())
        ? 'errors.field.invalid'
        : null;
    // Insertion order is the order refusals are shown in.
    final errors = <String, String>{
      'summary': ?summaryError,
      'amount': ?amountError,
      'currency': ?currencyError,
    };
    for (final field in type.fields) {
      final raw = (values[field.key] ?? '').trim();
      if (raw.isEmpty) {
        if (field.required) errors[field.key] = 'errors.field.required';
      } else if (field.type == NewDocumentFieldType.number &&
          parseLocalizedNumber(raw) == null) {
        errors[field.key] = 'errors.field.invalid';
      }
    }
    return NewDocumentValidationDto(FieldErrors(errors));
  }

  /// Field key to refusal key, in the order they are shown.
  final FieldErrors errors;

  bool get isValid => errors.isEmpty;
  String? get firstField => errors.firstField;
}

/// The refusal printed under one field: the local check first, then
/// the server's per-field reason.
String? newDocumentErrorLabel(
  String key, {
  required FieldErrors localErrors,
  required FieldErrors serverFieldErrors,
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
