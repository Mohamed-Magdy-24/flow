import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/utils/format.dart';

/// The two shapes a person reads a moment in, and the promise that neither carries an invisible
/// direction mark: a string with U+2066 in it compares unequal to itself once it has been through a
/// text field, breaks a search, and cannot be pasted anywhere useful.
void main() {
  final d = DateTime(2026, 12, 14, 16, 35, 12);

  test('English reads en-GB medium, day first', () {
    expect(formatDate(d), '14 Dec 2026');
    expect(formatDateTime(d), '14 Dec 2026, 16:35:12');
  });

  test('Arabic reads day first with Arabic-Indic digits', () {
    expect(formatDate(d, isAr: true), '١٤/١٢/٢٠٢٦');
    expect(formatDateTime(d, isAr: true), '١٤/١٢/٢٠٢٦، ٤:٣٥:١٢ م');
  });

  test('the hour is on a twelve-hour clock in Arabic, and midnight is 12 not 0', () {
    expect(formatDateTime(DateTime(2026, 1, 2, 0, 5), isAr: true), startsWith('٢/١/٢٠٢٦، ١٢:٠٥'));
    expect(formatDateTime(DateTime(2026, 1, 2, 12, 5), isAr: true), startsWith('٢/١/٢٠٢٦، ١٢:٠٥'));
  });

  test('no direction marks ride along in the string', () {
    for (final text in [formatDate(d), formatDate(d, isAr: true), formatDateTime(d), formatDateTime(d, isAr: true)]) {
      expect(text.contains('\u2066'), isFalse, reason: 'U+2066 in "$text"');
      expect(text.contains('\u2069'), isFalse, reason: 'U+2069 in "$text"');
      expect(text.contains('\u200e'), isFalse, reason: 'U+200E in "$text"');
      expect(text.contains('\u200f'), isFalse, reason: 'U+200F in "$text"');
    }
  });

  test('an unreadable timestamp keeps the fallback rather than inventing one', () {
    expect(formatTimestamp('not a date', fallback: '-'), '-');
    expect(formatTimestamp(null), '');
  });
}
