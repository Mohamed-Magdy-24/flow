import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/domain/automation_text.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_cubits.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_phase.dart';

/// One run card, display-ready, with the id its tap opens.
class AutomationRunCardDto {
  const AutomationRunCardDto({
    required this.id,
    required this.statusLabel,
    required this.statusTone,
    required this.whenLabel,
    required this.name,
    required this.metaLine,
    required this.whyLabel,
  });

  factory AutomationRunCardDto.fromPayload(
    PayloadDto run, {
    required PayloadDto? workflow,
    required Strings strings,
    required DateTime now,
  }) {
    final status = run.stringOr('status');
    final paper = run.stringOr('documentNumber').trim();
    final versionNo = run.string('versionNo')?.trim();
    return AutomationRunCardDto(
      id: run.stringOr('id'),
      statusLabel: catalogueSentence(strings, 'automation.runStatus', status),
      statusTone: AutomationStatus.fromCode(status).tone,
      whenLabel: automationWhen(
        strings,
        run.value('startedAt') ?? run.value('createdAt'),
      ),
      name: workflow == null
          ? strings('automationRunsWorkflowGone')
          : automationName(strings, workflow),
      metaLine: [
        if (paper.isNotEmpty) Strings.ltr(paper),
        if (versionNo != null && versionNo.isNotEmpty) 'v$versionNo',
        '${strings('automationRunsColumnsTook')} '
            '${durationLine(strings, run, now: now)}',
      ].join(' · '),
      whyLabel: reasonSentence(strings, run.value('reasonCode')),
    );
  }

  final String id;
  final String statusLabel;
  final Tone statusTone;
  final String whenLabel;
  final String name;
  final String metaLine;
  final String whyLabel;
}

/// Everything the runs screen prints.
class AutomationRunsViewDto {
  const AutomationRunsViewDto({
    required this.phase,
    required this.failureLabel,
    required this.rows,
  });

  factory AutomationRunsViewDto.fromState(
    ResourceState<RunsData> state, {
    required Strings strings,
    required DateTime now,
  }) {
    final resolved = automationPhaseOf(state, strings);
    final data = state is ResourceLoaded<RunsData> ? state.data : null;
    return AutomationRunsViewDto(
      phase: resolved.phase,
      failureLabel: resolved.failureLabel,
      rows: data == null
          ? const []
          : [
              for (final run in data.runs)
                AutomationRunCardDto.fromPayload(
                  run,
                  workflow: data.workflowOf(run),
                  strings: strings,
                  now: now,
                ),
            ],
    );
  }

  final AutomationPhase phase;
  final String? failureLabel;
  final List<AutomationRunCardDto> rows;

  bool get showEmpty => phase == AutomationPhase.ready && rows.isEmpty;
}
