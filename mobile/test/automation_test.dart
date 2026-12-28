import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/automation/domain/automation_text.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_run_detail.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_step.dart';

/// The run page is read by a person checking what an automation did to a paper, so these are the
/// lines that must never lie: the verdict, what a step sent, and what a rule left out of it.
void main() {
  const en = Strings('en');
  const ar = Strings('ar');

  AutomationAttempt? lastAttemptOf(AutomationStep s) => s.lastAttempt;

  Map<String, Object?> stepJson({
    String status = 'succeeded',
    String? reasonCode,
    String? raisedPaperId,
    PayloadDto? request,
    List<String> dropped = const [],
  }) => {
    'id': 's1',
    'nodeId': 'n1',
    'nodeKind': 'action',
    'seq': 2,
    'status': status,
    if (raisedPaperId != null) 'output': {'paperId': raisedPaperId},
    'attempt': 1,
    'reasonCode': reasonCode,
    'attempts': [
      {
        'attemptNo': 1,
        'request': request,
        'responseStatus': 200,
        'responseBody': '{"ok":true}',
        'droppedFields': dropped,
      },
    ],
  };

  AutomationStep step({
    String status = 'succeeded',
    String? reasonCode,
    String? raisedPaperId,
    PayloadDto? request,
    List<String> dropped = const [],
  }) => AutomationStep.fromPayload(
    PayloadDto(stepJson(status: status, reasonCode: reasonCode, raisedPaperId: raisedPaperId, request: request, dropped: dropped)),
  );

  AutomationRunDetail detail({
    String status = 'succeeded',
    List<Map<String, Object?>>? steps,
    String? reason,
  }) => AutomationRunDetail.fromPayload(PayloadDto({
    'run': {
      'status': status,
      'reasonCode': reason,
      'startedAt': '2026-12-14T07:00:00Z',
      'finishedAt': '2026-12-14T07:00:04Z',
    },
    'workflow': {
      'nameEn': 'Escalate late papers',
      'nameAr': 'تصعيد الأوراق المتأخرة',
    },
    'version': {
      'versionNo': 3,
      'definition': {
        'nodes': [
          {
            'id': 'n1',
            'kind': 'action',
            'labelEn': 'Call the supplier',
            'labelAr': 'الاتصال بالمورد',
          },
        ],
      },
    },
    'steps': steps ?? [stepJson()],
  }));

  test(
    'a finished run says so in both languages, in the catalogue\'s words',
    () {
      expect(verdictLine(en, detail()), en('automationRunsVerdictSucceeded'));
      expect(verdictLine(ar, detail()), ar('automationRunsVerdictSucceeded'));
    },
  );

  test('a failed run names the step, the catalogue\'s sentence for its reason, and the way forward', () {
    final line = verdictLine(
      en,
      detail(
        status: 'failed',
        steps: [stepJson(status: 'dead', reasonCode: 'no_holder')],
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
    final line = didLine(
      en,
      step(
        request: PayloadDto({
          'method': 'POST',
          'url': 'https://erp.example/hook',
          'body': {'amount': 1250},
        }),
      ),
      lastAttemptOf(
        step(
          request: PayloadDto({
            'method': 'POST',
            'url': 'https://erp.example/hook',
            'body': {'amount': 1250},
          }),
        ),
      ),
    );
    expect(line, 'POST https://erp.example/hook {"amount":1250}');
  });

  test('the fields a rule left out are named, in the body spelling', () {
    final s = step(dropped: ['salary', 'nationalId']);
    expect(leftOutLine(en, lastAttemptOf(s)), contains('salary, nationalId'));
    expect(leftOutLine(ar, lastAttemptOf(s)), contains('salary, nationalId'));
    expect(leftOutLine(en, lastAttemptOf(step())), isEmpty);
  });

  test(
    'a step that raised a paper says so instead of showing an empty body',
    () {
      final s = step(raisedPaperId: 'p1');
      expect(didLine(en, s, lastAttemptOf(s)), en('automationRunsDidRaisePaper'));
    },
  );
}
