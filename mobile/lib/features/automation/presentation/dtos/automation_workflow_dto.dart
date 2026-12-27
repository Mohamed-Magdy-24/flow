import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/domain/automation_text.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_phase.dart';

/// One workflow card, display-ready.
class AutomationWorkflowCardDto {
  const AutomationWorkflowCardDto({
    required this.name,
    required this.statusLabel,
    required this.statusTone,
    required this.metaLine,
    required this.failedLabel,
    required this.deadLabel,
  });

  factory AutomationWorkflowCardDto.fromPayload(
    PayloadDto workflow, {
    required Strings strings,
  }) {
    final status = workflow.stringOr('status');
    final versionNo = workflow.dto('version').string('versionNo')?.trim();
    final failed = workflow.dto('stats').integer('failed24h') ?? 0;
    final dead = workflow.dto('stats').integer('deadSteps') ?? 0;
    return AutomationWorkflowCardDto(
      name: automationName(strings, workflow),
      statusLabel: catalogueSentence(
        strings,
        'automation.workflows.state',
        status,
      ),
      statusTone: AutomationStatus.fromCode(status).tone,
      metaLine:
          '${versionNo == null || versionNo.isEmpty ? strings('automationWorkflowsNeverPublished') : 'v$versionNo'}'
          ' · ${triggerName(strings, workflow.dto('trigger').value('type'))}',
      failedLabel: failed > 0
          ? strings('automationWorkflowsFailedCount')
                .replaceAll('{count}', '$failed')
          : null,
      deadLabel: dead > 0
          ? strings('automationWorkflowsOverviewDead')
                .replaceAll('{count}', '$dead')
          : null,
    );
  }

  final String name;
  final String statusLabel;
  final Tone statusTone;
  final String metaLine;
  final String? failedLabel;
  final String? deadLabel;

  bool get showCounts => failedLabel != null || deadLabel != null;
}

/// Everything the workflows screen prints.
class AutomationWorkflowsViewDto {
  const AutomationWorkflowsViewDto({
    required this.phase,
    required this.failureLabel,
    required this.rows,
  });

  factory AutomationWorkflowsViewDto.fromState(
    ResourceState<List<PayloadDto>> state, {
    required Strings strings,
    required DateTime now,
  }) {
    final resolved = automationPhaseOf(state, strings);
    return AutomationWorkflowsViewDto(
      phase: resolved.phase,
      failureLabel: resolved.failureLabel,
      rows: state is ResourceLoaded<List<PayloadDto>>
          ? [
              for (final workflow in state.data)
                AutomationWorkflowCardDto.fromPayload(
                  workflow,
                  strings: strings,
                ),
            ]
          : const [],
    );
  }

  final AutomationPhase phase;
  final String? failureLabel;
  final List<AutomationWorkflowCardDto> rows;

  bool get showEmpty => phase == AutomationPhase.ready && rows.isEmpty;
}
