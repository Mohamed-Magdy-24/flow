import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/automation/domain/automation_simulation.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_condition.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_canvas_cubit.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_canvas_labels.dart';

/// Re-exported so the simulation panel reads its stop line from here.
String automationSimStopLine(Strings t, AutomationSimResult result) =>
    switch (result.stop) {
      AutomationSimStop.end => t('canvasTestRunStopEnd'),
      AutomationSimStop.noEdge => t('canvasTestRunStopNoEdge'),
      AutomationSimStop.missingSide =>
        t('canvasTestRunStopMissingSide').replaceAll(
          '{side}',
          automationCanvasSideLabel(t, result.missingSide) ?? '',
        ),
      AutomationSimStop.loopLimit => t('canvasTestRunStopLoopLimit'),
      AutomationSimStop.empty => t('canvasTestRunStopEmpty'),
    };

/// A condition field's name for a person, the web's way.
String automationFieldLabel(Strings t, String field) {
  const known = {
    'paper.number': 'automationFieldPaperNumber',
    'paper.amount': 'automationFieldPaperAmount',
    'paper.currency': 'automationFieldPaperCurrency',
    'paper.status': 'automationFieldPaperStatus',
    'paper.step': 'automationFieldPaperStep',
    'paper.typeCode': 'automationFieldPaperTypeCode',
    'paper.summary': 'automationFieldPaperSummary',
  };
  final key = known[field];
  if (key != null) return t(key);
  if (field.startsWith('paper.field.')) {
    return t('automationFieldOwnField')
        .replaceAll('{name}', field.substring('paper.field.'.length));
  }
  return field;
}

/// One visited card in the test route's result list.
class AutomationSimStepDto {
  const AutomationSimStepDto({required this.label, required this.sideLabel});

  final String label;
  final String? sideLabel;
}

/// Everything the test-route panel prints.
class AutomationSimulationDto {
  const AutomationSimulationDto({
    required this.title,
    required this.hint,
    required this.goLabel,
    required this.clearLabel,
    required this.canRun,
    required this.fields,
    required this.steps,
    required this.stopLine,
  });

  factory AutomationSimulationDto.fromData(
    WorkflowCanvasData? data, {
    required Strings strings,
  }) {
    final result = data?.result;
    return AutomationSimulationDto(
      title: strings('canvasTestRun'),
      hint: strings('canvasTestRunHint'),
      goLabel: strings('canvasTestRunGo'),
      clearLabel: strings('canvasTestRunClear'),
      canRun: (data?.detail.definition.nodes.isNotEmpty) ?? false,
      fields: [
        for (final input in data?.inputs ?? const <AutomationSimInput>[])
          (
            field: input.field,
            label: automationFieldLabel(strings, input.field),
            value: input.value,
          ),
      ],
      steps: [
        for (final step in result?.steps ?? const <AutomationSimStep>[])
          AutomationSimStepDto(
            label: _stepLabel(strings, data!, step.nodeId),
            sideLabel: automationCanvasSideLabel(strings, step.side),
          ),
      ],
      stopLine: result == null ? null : automationSimStopLine(strings, result),
    );
  }

  final String title;
  final String hint;
  final String goLabel;
  final String clearLabel;
  final bool canRun;
  final List<({String field, String label, String value})> fields;
  final List<AutomationSimStepDto> steps;
  final String? stopLine;

  bool get hasResult => stopLine != null;
}

String _stepLabel(Strings t, WorkflowCanvasData data, String nodeId) {
  final node = data.detail.definition.nodeById(nodeId);
  return node == null
      ? t('automationRunsNodeGone')
      : automationCanvasNodeLabel(t, node);
}
