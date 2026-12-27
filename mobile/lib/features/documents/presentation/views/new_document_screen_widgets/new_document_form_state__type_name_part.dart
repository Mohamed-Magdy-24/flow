part of '../new_document_screen.dart';

extension _NewDocumentFormStateParts2 on _NewDocumentFormState {
  String _typeName(PayloadDto x) => '${t.isAr ? x.value('nameAr') : x.value('nameEn')}';

  /// Checks the form where the person can see it: every refusal lands under
  /// its own field, and the first one is scrolled into view. Numbers typed
  /// with Arabic digits are read as the number they are.
  bool _validate() {
    final type = _type!;
    final errors = <String, String>{};
    final summary = _summary.text.trim();
    if (summary.isEmpty) {
      errors['summary'] = 'errors.field.required';
    } else if (summary.length < 3) {
      errors['summary'] = 'errors.field.invalid';
    }
    final amount = normalizeNumerals(_amount.text.trim());
    final amountRequired =
        PayloadDto.fromDynamic(type.value('formSchema'))['amountRequired'] == true;
    if (amount.isEmpty) {
      if (amountRequired) errors['amount'] = 'errors.field.required';
    } else if (!RegExp(r'^\d{1,16}(\.\d{1,2})?$').hasMatch(amount)) {
      errors['amount'] = 'errors.field.invalid';
    }
    if (amount.isNotEmpty &&
        !RegExp(r'^[A-Za-z]{3}$').hasMatch(_currency.text.trim())) {
      errors['currency'] = 'errors.field.invalid';
    }
    for (final f in _fields) {
      final key = '${f.value('key')}';
      final raw = (_values[key]?.text ?? '').trim();
      if (raw.isEmpty) {
        if (f.boolean('required') == true) errors[key] = 'errors.field.required';
      } else if (f.value('type') == 'number' && parseLocalizedNumber(raw) == null) {
        errors[key] = 'errors.field.invalid';
      }
    }
    _updateState(() {
      _errors
        ..clear()
        ..addAll(errors);
    });
    if (errors.isNotEmpty) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        final ctx = _fieldKeys[errors.keys.first]?.currentContext;
        if (ctx != null) {
          Scrollable.ensureVisible(
            ctx,
            alignment: 0.15,
            duration: const Duration(milliseconds: 200),
          );
        }
      });
    }
    return errors.isEmpty;
  }

  String? _errorFor(String key, NewDocumentState state) {
    final local = _errors[key];
    if (local != null) return t(local);
    final reason = state.fieldErrors[key];
    if (reason == null) return null;
    final sentence = t('errors.field.$reason');
    return sentence == 'errors.field.$reason'
        ? t('errors.field.invalid')
        : sentence;
  }
}
