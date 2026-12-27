import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/domain/automation_text.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_phase.dart';

/// One labelled fact on the run's meta card.
class AutomationFactDto {
  const AutomationFactDto(
    this.label,
    this.value, {
    this.mono = false,
    this.ltr = false,
  });

  final String label;
  final String value;
  final bool mono;
  final bool ltr;
}

/// One step card, display-ready.
class AutomationStepDto {
  const AutomationStepDto({
    required this.title,
    required this.statusLabel,
    required this.statusTone,
    required this.kindLine,
    required this.whyLabel,
    required this.didLabel,
    required this.didIsCall,
    required this.leftOutLabel,
    required this.backLabel,
  });

  factory AutomationStepDto.fromPayload(
    PayloadDto step, {
    required PayloadDto version,
    required Strings strings,
  }) {
    final status = step.stringOr('status');
    final attempt = lastAttempt(step);
    final did = didLine(strings, step, attempt);
    return AutomationStepDto(
      title:
          '${step.value('seq')} · '
          '${nodeLabel(strings, version, step.stringOr('nodeId'))}',
      statusLabel: catalogueSentence(strings, 'automation.stepStatus', status),
      statusTone: AutomationStatus.fromCode(status).tone,
      kindLine:
          '${catalogueSentence(strings, 'automation.nodeKind', step.value('nodeKind'))}'
          ' · ${strings('automationRunsColumnsAttempt')} ${step.value('attempt')}',
      whyLabel: reasonSentence(strings, step.value('reasonCode')),
      didLabel: did,
      didIsCall: RegExp(r'^(POST|PUT|PATCH|GET|DELETE) ').hasMatch(did),
      leftOutLabel: leftOutLine(strings, attempt),
      backLabel: returnedLine(attempt),
    );
  }

  final String title;
  final String statusLabel;
  final Tone statusTone;
  final String kindLine;
  final String whyLabel;
  final String didLabel;
  final bool didIsCall;
  final String leftOutLabel;
  final String backLabel;
}

/// Everything the run detail screen prints. Null sections are hidden;
/// nothing is invented for a missing piece.
class AutomationRunDetailViewDto {
  const AutomationRunDetailViewDto({
    required this.phase,
    required this.failureLabel,
    required this.verdict,
    required this.facts,
    required this.eventTitle,
    required this.eventBody,
    required this.steps,
  });

  factory AutomationRunDetailViewDto.fromState(
    ResourceState<PayloadDto> state, {
    required Strings strings,
    required DateTime now,
  }) {
    final resolved = automationPhaseOf(state, strings);
    final detail = state is ResourceLoaded<PayloadDto> ? state.data : null;
    if (detail == null) {
      return AutomationRunDetailViewDto(
        phase: resolved.phase,
        failureLabel: resolved.failureLabel,
        verdict: null,
        facts: const [],
        eventTitle: null,
        eventBody: null,
        steps: const [],
      );
    }
    final run = detail.dto('run');
    final workflow = detail.dto('workflow');
    final version = detail.dto('version');
    final paper = detail.dto('document');
    final versionNo = version.string('versionNo');
    final event = detail.dto('event');
    final payload = event.value('payload');
    final eventPayload = payload is Map ? event.dto('payload') : null;
    final nested = eventPayload?.dto('event');
    final chosen = nested != null && nested.isNotEmpty
        ? nested.toJson()
        : eventPayload?.value('trigger');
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
          catalogueSentence(
            strings,
            'automation.runStatus',
            run.stringOr('status'),
          ),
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
            paper.string('number') ?? strings('automationRunsDraftPaper'),
          ),
          ltr: paper.isNotEmpty,
        ),
        AutomationFactDto(
          strings('automationRunsActsAs'),
          detail.string('actorName') ?? '—',
        ),
        AutomationFactDto(
          strings('automationRunsColumnsStarted'),
          automationWhen(
            strings,
            run.value('startedAt') ?? run.value('createdAt'),
          ),
        ),
        AutomationFactDto(
          strings('automationRunsColumnsTook'),
          durationLine(strings, run, now: now),
        ),
      ],
      eventTitle:
          '${strings('automationRunsColumnsEvent')} · '
          '${automationWhen(strings, event.value('occurredAt'))}',
      eventBody:
          '${catalogueSentence(strings, 'automation.triggerKind', event.value('type'))}\n'
          '${eventPayload == null ? '—' : short(automationJson(chosen))}',
      steps: [
        for (final step in detail.list('steps'))
          AutomationStepDto.fromPayload(
            step,
            version: version,
            strings: strings,
          ),
      ],
    );
  }

  final AutomationPhase phase;
  final String? failureLabel;
  final String? verdict;
  final List<AutomationFactDto> facts;
  final String? eventTitle;
  final String? eventBody;
  final List<AutomationStepDto> steps;

  bool get showDetail => verdict != null;
  bool get showNoSteps => showDetail && steps.isEmpty;
}
