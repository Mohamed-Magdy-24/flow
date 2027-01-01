import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/documents/domain/field_reason_key.dart';

/// A refusal under a field says what is wrong with that field, in the reader's language. The list of
/// reasons the server can name lives beside the web's sentences
/// (web/src/i18n/backend-error-codes.json) and both surfaces keep the same table.
void main() {
  final contract =
      jsonDecode(File('../web/src/i18n/backend-error-codes.json').readAsStringSync())
          as Map<String, dynamic>;
  final reasons = (contract['fieldReasons'] as List).cast<String>();

  test('the table knows every reason the server can name', () {
    for (final reason in reasons) {
      expect(fieldReasonKeys.containsKey(reason), isTrue, reason: 'no key for $reason');
    }
  });

  for (final language in ['en', 'ar']) {
    test('every field reason has a $language sentence', () {
      final t = Strings(language);
      for (final reason in reasons) {
        final key = fieldReasonSentence(reason);
        expect(t(key), isNot(key), reason: '$language has no sentence for $reason ($key)');
      }
      // An unknown reason still says where the problem is rather than nothing.
      expect(t(fieldReasonSentence('something_new')), isNot('errors.field.invalid'));
    });
  }
}
