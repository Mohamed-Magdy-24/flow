import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/domain/automation_text.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_workflow.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_cubits.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_phase.dart';

/// One workflow card, display-ready, with the actions its state allows —
/// the same gates the web row uses: publish only a draft, pause only a
/// live workflow, resume only a paused one; edit and archive always.
class AutomationWorkflowCardDto {
  const AutomationWorkflowCardDto({
    required this.id,
    required this.name,
    required this.nameEn,
    required this.nameAr,
    required this.siteId,
    required this.ownerUserId,
    required this.actingUserId,
    required this.statusLabel,
    required this.statusTone,
    required this.metaLine,
    required this.failedLabel,
    required this.deadLabel,
    required this.canPublish,
    required this.canPause,
    required this.canResume,
    required this.busy,
    required this.openLabel,
    required this.editLabel,
    required this.publishLabel,
    required this.pauseLabel,
    required this.resumeLabel,
    required this.archiveLabel,
  });

  factory AutomationWorkflowCardDto.fromWorkflow(
    AutomationWorkflow workflow, {
    required Strings strings,
    required bool busy,
  }) {
    final status = workflow.status;
    final versionNo = workflow.versionNo?.trim();
    final failed = workflow.failed24h;
    final dead = workflow.deadSteps;
    return AutomationWorkflowCardDto(
      id: workflow.id,
      name: automationName(strings, workflow),
      nameEn: workflow.nameEn,
      nameAr: workflow.nameAr,
      siteId: workflow.siteId,
      ownerUserId: workflow.ownerUserId,
      actingUserId: workflow.actingUserId,
      statusLabel: catalogueSentence(
        strings,
        'automation.workflows.state',
        status,
      ),
      statusTone: AutomationStatus.fromCode(status).tone,
      metaLine:
          '${versionNo == null || versionNo.isEmpty ? strings('automationWorkflowsNeverPublished') : 'v$versionNo'}'
          ' · ${triggerName(strings, workflow.triggerType)}',
      failedLabel: failed > 0
          ? strings('automationWorkflowsFailedCount')
                .replaceAll('{count}', '$failed')
          : null,
      deadLabel: dead > 0
          ? strings('automationWorkflowsOverviewDead')
                .replaceAll('{count}', '$dead')
          : null,
      canPublish: status == 'draft',
      canPause: status == 'live',
      canResume: status == 'paused',
      busy: busy,
      openLabel: strings('automationWorkflowsOpen'),
      editLabel: strings('commonEdit'),
      publishLabel: strings('automationWorkflowsPublish'),
      pauseLabel: strings('automationWorkflowsPause'),
      resumeLabel: strings('automationWorkflowsResume'),
      archiveLabel: strings('automationWorkflowsArchive'),
    );
  }

  final String id;
  final String name;
  final String nameEn;
  final String nameAr;
  final String siteId;
  final String ownerUserId;
  final String actingUserId;
  final String statusLabel;
  final Tone statusTone;
  final String metaLine;
  final String? failedLabel;
  final String? deadLabel;
  final bool canPublish;
  final bool canPause;
  final bool canResume;

  /// An action is running on this row; its buttons wait.
  final bool busy;
  final String openLabel;
  final String editLabel;
  final String publishLabel;
  final String pauseLabel;
  final String resumeLabel;
  final String archiveLabel;

  bool get showCounts => failedLabel != null || deadLabel != null;
  bool get actionsEnabled => !busy && id.isNotEmpty;
}

/// Everything the workflows screen prints.
class AutomationWorkflowsViewDto {
  const AutomationWorkflowsViewDto({
    required this.phase,
    required this.failureLabel,
    required this.rows,
    required this.newLabel,
  });

  factory AutomationWorkflowsViewDto.fromState(
    ResourceState<WorkflowsData> state, {
    required Strings strings,
    required DateTime now,
  }) {
    final resolved = automationPhaseOf(state, strings);
    final data = state is ResourceLoaded<WorkflowsData> ? state.data : null;
    return AutomationWorkflowsViewDto(
      phase: resolved.phase,
      failureLabel: resolved.failureLabel,
      newLabel: strings('automationWorkflowsNew'),
      rows: data == null
          ? const []
          : [
              for (final workflow in data.workflows)
                AutomationWorkflowCardDto.fromWorkflow(
                  workflow,
                  strings: strings,
                  busy: data.busyId == workflow.id,
                ),
            ],
    );
  }

  final AutomationPhase phase;
  final String? failureLabel;
  final List<AutomationWorkflowCardDto> rows;
  final String newLabel;

  bool get showEmpty => phase == AutomationPhase.ready && rows.isEmpty;
}
