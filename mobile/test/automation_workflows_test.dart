import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_workflow_draft.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_cubits.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_run_detail_dto.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_workflow_dto.dart';

import 'automation_test_support.dart';

/// Managing workflows on the phone offers exactly what the web page
/// offers for the same state, under the same form gate.
void main() {
  const en = Strings('en');
  const ar = Strings('ar');

  group('workflow management parity with the web page', () {
    test('only the action the web row offers for the state is offered', () {
      final draft = AutomationWorkflowCardDto.fromWorkflow(
        automationWorkflow('draft'),
        strings: en,
        busy: false,
      );
      expect(draft.canPublish, isTrue);
      expect(draft.canPause, isFalse);
      expect(draft.canResume, isFalse);
      final live = AutomationWorkflowCardDto.fromWorkflow(
        automationWorkflow('live'),
        strings: ar,
        busy: false,
      );
      expect(live.canPause, isTrue);
      expect(live.pauseLabel, ar('automationWorkflowsPause'));
      final paused = AutomationWorkflowCardDto.fromWorkflow(
        automationWorkflow('paused'),
        strings: en,
        busy: true,
      );
      expect(paused.canResume, isTrue);
      expect(paused.actionsEnabled, isFalse);
    });

    test('the form gate is the web gate and all-factories sends null', () {
      const draft = AutomationWorkflowDraft(
        nameEn: ' Flow ',
        nameAr: 'مسار',
        siteId: '',
        ownerUserId: 'u1',
        actingUserId: 'u2',
      );
      expect(draft.valid, isTrue);
      expect(draft.toPayload()['siteId'], isNull);
      expect(draft.toPayload()['nameEn'], 'Flow');
      const missing = AutomationWorkflowDraft(
        nameEn: 'Flow',
        nameAr: '',
        siteId: '',
        ownerUserId: 'u1',
        actingUserId: '',
      );
      expect(missing.valid, isFalse);
    });

    test('cancel only while live, replay only on a dead or failed step', () {
      AutomationRunDetailViewDto dto(String status, String stepStatus) =>
          AutomationRunDetailViewDto.fromState(
            ResourceLoaded(
              RunDetailData(
                automationRunDetail(
                  status: status,
                  steps: [automationStepPayload(status: stepStatus)],
                ),
              ),
            ),
            strings: en,
            now: DateTime.utc(2026, 12, 14),
          );
      expect(dto('running', 'succeeded').canCancel, isTrue);
      expect(dto('succeeded', 'succeeded').canCancel, isFalse);
      expect(dto('failed', 'dead').steps.single.canReplay, isTrue);
      expect(dto('failed', 'dead').steps.single.stepId, 's1');
      expect(dto('failed', 'succeeded').steps.single.canReplay, isFalse);
    });

    test('cubit actions call the repository and reload the list', () async {
      final repo = FakeAutomationRepository([automationWorkflow('live')]);
      final cubit = WorkflowsCubit(repo);
      await cubit.stream.firstWhere((s) => s is ResourceLoaded<WorkflowsData>);
      await cubit.pause('w1');
      expect(repo.calls, ['pause:w1']);
      final state = cubit.state;
      expect(state, isA<ResourceLoaded<WorkflowsData>>());
      expect((state as ResourceLoaded<WorkflowsData>).data.busyId, isNull);
      await cubit.close();
    });
  });
}
