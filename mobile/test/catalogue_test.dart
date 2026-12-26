import 'package:flow_mobile/core/domain/payload_dto.dart';

import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/l10n/strings.dart';

/// Guards against a screen printing the inside of the machine.
///
/// Two raw keys reached a phone screen before this test existed: "role.administrator" on the type
/// editor and "canvas.triggerLabel" on the cycle board. Each was fixed by hand, which fixes the
/// instance and not the pattern. These tests fail the build instead:
///   1. both catalogues carry exactly the same keys,
///   2. every string literal the app asks for resolves in English and in Arabic,
///   3. no translated value is itself a catalogue key or a dotted key, so nothing renders one.
void main() {
  Map<String, String> arb(String name) {
    final raw = PayloadDto.fromDynamic(
      jsonDecode(File('lib/core/l10n/$name').readAsStringSync()),
    );
    return {
      for (final e in raw.entries)
        if (!e.key.startsWith('@')) e.key: '${e.value}',
    };
  }

  final en = arb('app_en.arb');
  final ar = arb('app_ar.arb');
  const enStrings = Strings('en');
  const arStrings = Strings('ar');

  test('both catalogues carry the same keys', () {
    expect(
      en.keys.toSet().difference(ar.keys.toSet()),
      isEmpty,
      reason: 'keys missing from Arabic',
    );
    expect(
      ar.keys.toSet().difference(en.keys.toSet()),
      isEmpty,
      reason: 'keys missing from English',
    );
  });

  test('no value is a catalogue key or a dotted key', () {
    final keys = en.keys.toSet();
    final dotted = RegExp(r'^[a-zA-Z][a-zA-Z0-9]*(\.[a-zA-Z][a-zA-Z0-9]*)+$');
    final offenders = <String>[];
    for (final locale in {'en': en, 'ar': ar}.entries) {
      for (final entry in locale.value.entries) {
        final value = entry.value;
        if (keys.contains(value) || dotted.hasMatch(value)) {
          offenders.add('${locale.key} ${entry.key} = "$value"');
        }
      }
    }
    expect(
      offenders,
      isEmpty,
      reason:
          'a value that is itself a key renders as a key:\n${offenders.join('\n')}',
    );
  });

  test('every key the screens ask for resolves in both languages', () {
    // Literal keys only: a key built from a variable is checked by the screens' own tests.
    final call = RegExp(r"""\bt\(\s*'([^'$\\]+)'\s*\)""");
    final used = <String>{};
    for (final file in Directory(
      'lib',
    ).listSync(recursive: true).whereType<File>()) {
      if (!file.path.endsWith('.dart')) continue;
      if (file.path.contains('core/l10n/')) continue;
      for (final m in call.allMatches(file.readAsStringSync())) {
        used.add(m.group(1)!);
      }
    }
    expect(
      used.length,
      greaterThan(100),
      reason: 'the scan found too few keys to be meaningful',
    );
    final missing = <String>[];
    for (final key in used) {
      final english = enStrings(key);
      final arabic = arStrings(key);
      if (english == key) missing.add('$key (English)');
      if (arabic == key) missing.add('$key (Arabic)');
    }
    expect(
      missing.toSet(),
      isEmpty,
      reason:
          'the phone asks for keys the catalogue does not have:\n${missing.toSet().join('\n')}',
    );
  });
}
