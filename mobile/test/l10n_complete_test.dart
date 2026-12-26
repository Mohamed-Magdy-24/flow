import 'package:flow_mobile/core/domain/payload_dto.dart';

import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

/// gen-l10n refuses a whole ARB file when one resource name is not a valid Dart name, and it does
/// so quietly: exit 0, a line about l10n.yaml, and no generated file. That is how 227 strings sat in
/// the ARB and were absent from the app while every other test passed - a test that asks for a
/// string and gets the key back still passes. These two checks turn that silence into a red build.
void main() {
  Set<String> arbStrings(String locale) {
    final arb = PayloadDto.fromDynamic(
      jsonDecode(File('lib/core/l10n/app_$locale.arb').readAsStringSync()),
    );
    return arb.keys.where((k) => !k.startsWith('@')).toSet();
  }

  Set<String> generated() {
    final src = File('lib/core/l10n/strings_lookup.g.dart').readAsStringSync();
    return RegExp(
      r"^\s*'([A-Za-z0-9_]+)' =>",
      multiLine: true,
    ).allMatches(src).map((m) => m.group(1)!).toSet();
  }

  for (final locale in ['en', 'ar']) {
    test('every $locale string in the ARB reaches the generated lookup', () {
      final missing = arbStrings(locale).difference(generated());
      expect(
        missing,
        isEmpty,
        reason:
            '${missing.length} strings are in app_$locale.arb and not in strings_lookup.g.dart, '
            'so the app would draw a key or a blank where a sentence belongs: ${missing.take(12).join(', ')}',
      );
    });
  }

  test('both locales carry the same keys', () {
    final en = arbStrings('en');
    final ar = arbStrings('ar');
    expect(
      en.difference(ar),
      isEmpty,
      reason: 'in English only: ${en.difference(ar).take(12).join(', ')}',
    );
    expect(
      ar.difference(en),
      isEmpty,
      reason: 'in Arabic only: ${ar.difference(en).take(12).join(', ')}',
    );
  });
}
