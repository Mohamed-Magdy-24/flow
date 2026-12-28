import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/domain/automation_text.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_step.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_phase.dart';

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

/// One step card, display-ready, with replay where the web offers it.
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
    required this.stepId,
    required this.canReplay,
    required this.replayBusy,
    required this.replayLabel,
  });

  factory AutomationStepDto.fromStep(
    AutomationStep step, {
    required List<AutomationNode> nodes,
    required Strings strings,
    String? busyKey,
  }) {
    final status = step.status;
    final attempt = step.lastAttempt;
    final did = didLine(strings, step, attempt);
    return AutomationStepDto(
      title: '${step.seq} · ${nodeLabel(strings, nodes, step.nodeId)}',
      statusLabel: catalogueSentence(strings, 'automation.stepStatus', status),
      statusTone: AutomationStatus.fromCode(status).tone,
      kindLine:
          '${catalogueSentence(strings, 'automation.nodeKind', step.nodeKind)}'
          ' · ${strings('automationRunsColumnsAttempt')} ${step.attempt}',
      whyLabel: reasonSentence(strings, step.reasonCode),
      didLabel: did,
      didIsCall: RegExp(r'^(POST|PUT|PATCH|GET|DELETE) ').hasMatch(did),
      leftOutLabel: leftOutLine(strings, attempt),
      backLabel: returnedLine(attempt),
      stepId: step.id,
      // The web offers replay only on a dead or failed step.
      canReplay:
          step.id.isNotEmpty &&
          (step.status == 'dead' || step.status == 'failed'),
      replayBusy: busyKey == step.id,
      replayLabel: strings('automationRunsReplay'),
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
  final String stepId;
  final bool canReplay;
  final bool replayBusy;
  final String replayLabel;
}
