import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/l10n/strings.dart';

/// A refusal has to say why, in the same words the web uses.
///
/// The web resolves an error in this order: the reason the server named on a field, then the error
/// code, then a generic sentence. The phone used to collapse all three into "Something went wrong",
/// which left a person on a phone unable to see why a paper would not move. These tests hold the
/// order, and hold that a sentence is a sentence and never a key.
void main() {
  const en = Strings('en');
  const ar = Strings('ar');

  test('the reason the server named on a field wins', () {
    final failure = Failure.from(
      ApiException(
        409,
        PayloadDto({
          'error': {
            'code': 'conflict',
            'fields': {'step': 'not_open'},
          },
        }),
      ),
    );
    final sentence = failure.sentence(en);
    expect(sentence, isNot('errors.detail.not_open'));
    expect(sentence.toLowerCase(), contains('open'));
    expect(failure.sentence(ar), isNot('errors.detail.not_open'));
  });

  test('without a reason, the error code speaks', () {
    final failure = Failure.from(
      ApiException(
        403,
        PayloadDto({
          'error': {'code': 'forbidden'},
        }),
      ),
    );
    expect(failure.sentence(en), isNot('errors.forbidden'));
    expect(failure.sentence(ar), isNot('errors.forbidden'));
  });

  test('an unknown code still reads as a sentence, never as a key', () {
    final failure = Failure.from(
      ApiException(
        422,
        PayloadDto({
          'error': {'code': 'some_new_code_nobody_translated'},
        }),
      ),
    );
    final sentence = failure.sentence(en);
    expect(sentence, isNot(contains('errors.')));
    expect(sentence.trim(), isNotEmpty);
  });

  test('a network failure keeps its own sentence', () {
    final failure = Failure.from(const SocketishError());
    expect(failure.sentence(en), isNot('network'));
  });

  test('a refusal that names a rule and an amount fills both in, in either language', () {
    final failure = Failure.from(
      ApiException(
        422,
        PayloadDto({
          'error': {
            'code': 'validation_failed',
            'fields': {
              'step': 'no_holder',
              'stage': '2',
              'rule': 'Purchases above 500 need finance',
              'reason': 'holder_rule_amount',
              'amount': '600.00',
            },
          },
        }),
      ),
    );
    final english = failure.sentence(en);
    expect(english, isNot(contains('{')));
    expect(english, contains('Purchases above 500 need finance'));
    expect(english, contains('600.00'));
    expect(english.toLowerCase(), isNot(contains('department')));
    final arabic = failure.sentence(ar);
    expect(arabic, isNot(contains('{')));
    expect(arabic, contains('Purchases above 500 need finance'));
    expect(arabic, contains('600.00'));
    expect(RegExp(r'[\u0600-\u06FF]').hasMatch(arabic), isTrue);
  });
}

/// Stands in for a transport failure: anything that is not an ApiException.
class SocketishError implements Exception {
  const SocketishError();
}
