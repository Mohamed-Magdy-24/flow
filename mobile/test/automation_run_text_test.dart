import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/automation/domain/automation_text.dart';

import 'automation_test_support.dart';

/// The run page is read by a person checking what an automation did to a paper, so these are the
/// lines that must never lie: the verdict, what a step sent, and what a rule left out of it.
void main() {
  const en = Strings('en');
  const ar = Strings('ar');

  test(
    'a finished run says so in both languages, in the catalogue\'s words',
    () {
      expect(
        verdictLine(en, automationRunDetail()),
        en('automationRunsVerdictSucceeded'),
      );
      expect(
        verdictLine(ar, automationRunDetail()),
        ar('automationRunsVerdictSucceeded'),
      );
    },
  );

  test('a failed run names the step, the catalogue\'s sentence for its reason, and the way forward', () {
    final line = verdictLine(
      en,
      automationRunDetail(
        status: 'failed',
        steps: [automationStepPayload(status: 'dead', reasonCode: 'no_holder')],
      ),
    );
    expect(line, contains('Step 2'));
    expect(line, contains('Call the supplier'));
    expect(line, contains('Nobody would receive this stage'));
    expect(line, contains('Replay'));
  });

  test(
    'a reason code the catalogue does not know is never printed as a code',
    () {
      final line = reasonSentence(en, 'some_future_code');
      expect(line, isNot(contains('some_future_code')));
      expect(line, en('automationRunsReasonUnknown'));
    },
  );

  test('what a step sent is the address and the body as it left', () {
    final s = automationStep(
      request: PayloadDto({
        'method': 'POST',
        'url': 'https://erp.example/hook',
        'body': {'amount': 1250},
      }),
    );
    expect(
      didLine(en, s, s.lastAttempt),
      'POST https://erp.example/hook {"amount":1250}',
    );
  });

  test('the fields a rule left out are named, in the body spelling', () {
    final s = automationStep(dropped: ['salary', 'nationalId']);
    expect(leftOutLine(en, s.lastAttempt), contains('salary, nationalId'));
    expect(leftOutLine(ar, s.lastAttempt), contains('salary, nationalId'));
    expect(leftOutLine(en, automationStep().lastAttempt), isEmpty);
  });

  test(
    'a step that raised a paper says so instead of showing an empty body',
    () {
      final s = automationStep(raisedPaper: true);
      expect(didLine(en, s, s.lastAttempt), en('automationRunsDidRaisePaper'));
    },
  );
}
