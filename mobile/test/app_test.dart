import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/l10n/strings.dart';

void main() {
  test('English and Arabic share the same keys', () {
    expect(arKeys, enKeys);
  });
  test('every status has a label in both languages', () {
    for (final k in [
      'DRAFT',
      'IN_REVIEW',
      'AT_PURCHASING',
      'RETURNED_TO_ADMIN',
      'RETURNED',
      'APPROVED',
      'PAID',
      'CANCELLED',
    ]) {
      expect(const Strings('en')(k), isNot(k));
      expect(const Strings('ar')(k), isNot(k));
    }
  });
  test('names are isolated for mixed-direction text', () {
    expect(Strings.iso('Adel'), '\u2068Adel\u2069');
  });
}
