import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/utils/format.dart';

/// The two shapes a person reads a moment in, and the promise that neither carries an invisible
/// direction mark: a string with U+2066 in it compares unequal to itself once it has been through a
/// text field, breaks a search, and cannot be pasted anywhere useful.
void main() {
  final d = DateTime(2026, 12, 14, 16, 35, 12);

  test('English reads en-GB medium, day first', () {
    expect(formatDate(d), '14 Dec 2026');
    expect(formatDateTime(d), '14 Dec 2026, 16:35');
    expect(formatDateTime(d, seconds: true), '14 Dec 2026, 16:35:12');
  });

  test('Arabic reads day first with Latin digits', () {
    expect(formatDate(d, isAr: true), '14/12/2026');
    expect(formatDateTime(d, isAr: true), '14/12/2026، 4:35 م');
    expect(
      formatDateTime(d, isAr: true, seconds: true),
      '14/12/2026، 4:35:12 م',
    );
  });

  test('the Arabic day and month are padded, as the web writes them', () {
    // The web renders 5 January as 05/01/2027; a phone showing 5/1/2027 beside it reads as another date.
    expect(formatDate(DateTime(2027, 1, 5), isAr: true), '05/01/2027');
    expect(
      formatDateTime(DateTime(2027, 1, 5, 9, 4), isAr: true),
      '05/01/2027، 9:04 ص',
    );
    // English keeps en-GB medium, which does not pad a day.
    expect(formatDate(DateTime(2027, 1, 5)), '5 Jan 2027');
    expect(formatDateTime(DateTime(2027, 1, 5, 9, 4)), '5 Jan 2027, 09:04');
  });

  test(
    'the hour is on a twelve-hour clock in Arabic, and midnight is 12 not 0',
    () {
      expect(
        formatDateTime(DateTime(2026, 1, 2, 0, 5), isAr: true),
        startsWith('02/01/2026، 12:05'),
      );
      expect(
        formatDateTime(DateTime(2026, 1, 2, 12, 5), isAr: true),
        startsWith('02/01/2026، 12:05'),
      );
    },
  );

  test('no direction marks ride along in the string', () {
    for (final text in [
      formatDate(d),
      formatDate(d, isAr: true),
      formatDateTime(d),
      formatDateTime(d, isAr: true),
    ]) {
      expect(text.contains('\u2066'), isFalse, reason: 'U+2066 in "$text"');
      expect(text.contains('\u2069'), isFalse, reason: 'U+2069 in "$text"');
      expect(text.contains('\u200e'), isFalse, reason: 'U+200E in "$text"');
      expect(text.contains('\u200f'), isFalse, reason: 'U+200F in "$text"');
    }
  });

  test(
    'an unreadable timestamp keeps the fallback rather than inventing one',
    () {
      expect(formatTimestamp('not a date', fallback: '-'), '-');
      expect(formatTimestamp(null), '');
    },
  );
}
