import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/automation/domain/automation_text.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_cubits.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_phase.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_step_dto.dart';

export 'package:flow_mobile/features/automation/presentation/dtos/automation_step_dto.dart';

/// Everything the run detail screen prints; null sections are hidden.
class AutomationRunDetailViewDto {
  const AutomationRunDetailViewDto({
    required this.phase,
    required this.failureLabel,
    required this.verdict,
    required this.facts,
    required this.eventTitle,
    required this.eventBody,
    required this.steps,
    required this.canCancel,
    required this.cancelBusy,
    required this.cancelLabel,
  });

  factory AutomationRunDetailViewDto.fromState(
    ResourceState<RunDetailData> state, {
    required Strings strings,
    required DateTime now,
  }) {
    final resolved = automationPhaseOf(state, strings);
    final data = state is ResourceLoaded<RunDetailData> ? state.data : null;
    final detail = data?.detail;
    if (detail == null) {
      return AutomationRunDetailViewDto(
        phase: resolved.phase,
        failureLabel: resolved.failureLabel,
        verdict: null,
        facts: const [],
        eventTitle: null,
        eventBody: null,
        steps: const [],
        canCancel: false,
        cancelBusy: false,
        cancelLabel: strings('automationRunsCancel'),
      );
    }
    final run = detail.run;
    final workflow = detail.workflow;
    final versionNo = detail.versionNo;
    final event = detail.event;
    return AutomationRunDetailViewDto(
      phase: resolved.phase,
      failureLabel: resolved.failureLabel,
      verdict: verdictLine(strings, detail),
      facts: [
        AutomationFactDto(
          strings('automationRunsColumnsWorkflow'),
          automationName(strings, workflow),
        ),
        AutomationFactDto(
          strings('commonStatus'),
          catalogueSentence(strings, 'automation.runStatus', run.status),
        ),
        AutomationFactDto(
          strings('automationWorkflowsVersion'),
          versionNo == null
              ? strings('automationWorkflowsNeverPublished')
              : 'v$versionNo',
        ),
        AutomationFactDto(
          strings('automationRunsColumnsPaper'),
          Strings.ltr(
            detail.paperNumber ?? strings('automationRunsDraftPaper'),
          ),
          ltr: detail.hasPaper,
        ),
        AutomationFactDto(
          strings('automationRunsActsAs'),
          detail.actorName ?? '—',
        ),
        AutomationFactDto(
          strings('automationRunsColumnsStarted'),
          automationWhen(strings, run.beganAt),
        ),
        AutomationFactDto(
          strings('automationRunsColumnsTook'),
          durationLine(strings, run, now: now),
        ),
      ],
      eventTitle:
          '${strings('automationRunsColumnsEvent')} · '
          '${automationWhen(strings, event.occurredAt)}',
      eventBody:
          '${catalogueSentence(strings, 'automation.triggerKind', event.type)}\n'
          '${event.hasPayload ? short(automationJson(event.payloadJson)) : '—'}',
      steps: [
        for (final step in detail.steps)
          AutomationStepDto.fromStep(
            step,
            nodes: detail.nodes,
            strings: strings,
            busyKey: data?.busyKey,
          ),
      ],
      // The web offers cancel only while the run is live.
      canCancel:
          run.id.isNotEmpty &&
          (run.status == 'queued' ||
              run.status == 'running' ||
              run.status == 'waiting'),
      cancelBusy: data?.busyKey == 'cancel',
      cancelLabel: strings('automationRunsCancel'),
    );
  }

  final AutomationPhase phase;
  final String? failureLabel;
  final String? verdict;
  final List<AutomationFactDto> facts;
  final String? eventTitle;
  final String? eventBody;
  final List<AutomationStepDto> steps;
  final bool canCancel;
  final bool cancelBusy;
  final String cancelLabel;

  bool get showDetail => verdict != null;
  bool get showNoSteps => showDetail && steps.isEmpty;
}
