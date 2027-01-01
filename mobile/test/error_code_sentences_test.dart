import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/l10n/strings.dart';

/// Every refusal the server can answer with has a sentence on the phone too, in both languages.
/// The list of codes lives beside the web's sentences (web/src/i18n/backend-error-codes.json) and a
/// backend test proves the server emits nothing outside it, so the three surfaces cannot drift: a
/// code the app has not been taught would reach a person as "Something went wrong".
void main() {
  final contract =
      jsonDecode(File('../web/src/i18n/backend-error-codes.json').readAsStringSync())
          as Map<String, dynamic>;
  final codes = (contract['codes'] as List).cast<String>();
  final detailReasons = (contract['detailReasons'] as List).cast<String>();

  test('the contract lists the codes the server sends', () {
    expect(codes.length, greaterThan(5));
  });

  test('a code with no sentence falls back to its own key, which is what this catches', () {
    // The guard only works because the lookup hands back the key itself when it has no sentence.
    expect(const Strings('en')('errors.not_a_real_code'), 'errors.not_a_real_code');
  });

  for (final language in ['en', 'ar']) {
    test('every detail reason has a $language sentence', () {
      final t = Strings(language);
      for (final reason in detailReasons) {
        final key = 'errors.detail.$reason';
        expect(t(key), isNot(key), reason: '$language has no sentence for $reason');
      }
    });

    test('every server code has a $language sentence', () {
      final t = Strings(language);
      for (final code in codes) {
        final key = 'errors.$code';
        expect(t(key), isNot(key), reason: '$language has no sentence for $code');
        expect(t(key).trim(), isNotEmpty);
      }
    });
  }
}
