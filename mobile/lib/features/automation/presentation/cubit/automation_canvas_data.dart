import 'package:flow_mobile/features/automation/domain/automation_simulation.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_canvas_options.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_condition.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_definition.dart';

/// A wire being drawn: the card it leaves and the side it leaves by.
final class AutomationPendingConnect {
  const AutomationPendingConnect({required this.from, required this.side});

  final String from;
  final String? side;
}

/// What the canvas screen holds at once: the workflow's drawing as it is
/// being edited, the card being read, the test route's sample values and
/// last walk, and the editor's own state — dirty, history, a wire being
/// drawn, the server's standing issues, and the inspector's options.
class WorkflowCanvasData {
  const WorkflowCanvasData({
    required this.detail,
    required this.selectedNodeId,
    required this.inputs,
    required this.result,
    this.dirty = false,
    this.past = const [],
    this.future = const [],
    this.pending,
    this.issues = const [],
    this.busy = false,
    this.options = AutomationCanvasOptions.empty,
    this.optionsFailed = false,
    this.savedVersionNo,
    this.expanded = false,
    this.dragging = false,
    this.commentDraft = '',
  });

  factory WorkflowCanvasData.of(
    AutomationWorkflowDetail detail, {
    AutomationCanvasOptions options = AutomationCanvasOptions.empty,
    bool optionsFailed = false,
  }) => WorkflowCanvasData(
    detail: detail,
    selectedNodeId: null,
    inputs: [
      for (final field in automationConditionFields(detail.definition))
        AutomationSimInput(field: field, value: ''),
    ],
    result: null,
    options: options,
    optionsFailed: optionsFailed,
  );

  final AutomationWorkflowDetail detail;
  final String? selectedNodeId;
  final List<AutomationSimInput> inputs;
  final AutomationSimResult? result;
  final bool dirty;
  final List<AutomationDefinition> past;
  final List<AutomationDefinition> future;
  final AutomationPendingConnect? pending;
  final List<AutomationDefinitionIssue> issues;
  final bool busy;
  final AutomationCanvasOptions options;

  /// The inspector's options could not be read, so its pickers hold
  /// only the values already on the cards; the screen says so rather
  /// than letting an empty picker read as "nothing else exists".
  final bool optionsFailed;

  /// The draft version the last save landed in, until a reload reads it
  /// back as the detail's own draft version.
  final String? savedVersionNo;
  final bool expanded;
  final bool dragging;
  final String commentDraft;

  AutomationDefinition get definition => detail.definition;
  bool get canUndo => past.isNotEmpty;
  bool get canRedo => future.isNotEmpty;

  WorkflowCanvasData copyWith({
    AutomationWorkflowDetail? detail,
    String? selectedNodeId,
    bool clearSelection = false,
    List<AutomationSimInput>? inputs,
    AutomationSimResult? result,
    bool clearResult = false,
    bool? dirty,
    List<AutomationDefinition>? past,
    List<AutomationDefinition>? future,
    AutomationPendingConnect? pending,
    bool clearPending = false,
    List<AutomationDefinitionIssue>? issues,
    bool? busy,
    String? savedVersionNo,
    bool? expanded,
    bool? dragging,
    String? commentDraft,
  }) => WorkflowCanvasData(
    detail: detail ?? this.detail,
    selectedNodeId: clearSelection
        ? null
        : selectedNodeId ?? this.selectedNodeId,
    inputs: inputs ?? this.inputs,
    result: clearResult ? null : result ?? this.result,
    dirty: dirty ?? this.dirty,
    past: past ?? this.past,
    future: future ?? this.future,
    pending: clearPending ? null : pending ?? this.pending,
    issues: issues ?? this.issues,
    busy: busy ?? this.busy,
    options: options,
    optionsFailed: optionsFailed,
    savedVersionNo: savedVersionNo ?? this.savedVersionNo,
    expanded: expanded ?? this.expanded,
    dragging: dragging ?? this.dragging,
    commentDraft: commentDraft ?? this.commentDraft,
  );
}
