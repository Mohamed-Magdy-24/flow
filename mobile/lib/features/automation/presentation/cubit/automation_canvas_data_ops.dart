import 'package:flow_mobile/features/automation/domain/automation_simulation.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_condition.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_config_patch.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_canvas_options.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_definition.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_node_comment.dart';
import 'package:flow_mobile/features/automation/domain/repositories/automation_repository.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_canvas_data.dart';

/// One drawing edit applied to the canvas state: history recorded
/// (coalesced while typing or dragging, as the web board does), dirty
/// set, test route reset to the fields the new drawing reads.
({WorkflowCanvasData data, int lastEditAt}) canvasEdited(
  WorkflowCanvasData data,
  AutomationDefinition next, {
  required int lastEditAt,
  bool structural = false,
  String? select,
  bool clearSelection = false,
}) {
  final now = DateTime.now().millisecondsSinceEpoch;
  final coalesce =
      !structural && now - lastEditAt < 600 && data.past.isNotEmpty;
  return (
    lastEditAt: coalesce ? lastEditAt : now,
    data: data.copyWith(
      detail: data.detail.withDefinition(next),
      dirty: true,
      past: coalesce
          ? data.past
          : [...data.past.skip(data.past.length > 49 ? 1 : 0), data.definition],
      future: const [],
      selectedNodeId: select,
      clearSelection: clearSelection,
      clearResult: true,
      inputs: [
        for (final field in automationConditionFields(next))
          AutomationSimInput(
            field: field,
            value:
                data.inputs
                    .where((input) => input.field == field)
                    .map((input) => input.value)
                    .firstOrNull ??
                '',
          ),
      ],
    ),
  );
}

AutomationDefinition canvasNodeMoved(
  WorkflowCanvasData data,
  String nodeId,
  double dx,
  double dy,
) => data.definition.copyWith(
  nodes: [
    for (final n in data.definition.nodes)
      n.id == nodeId ? n.copyWith(x: n.x + dx, y: n.y + dy) : n,
  ],
);

AutomationDefinition canvasNodeRenamed(
  WorkflowCanvasData data,
  String nodeId, {
  String? labelEn,
  String? labelAr,
}) => data.definition.copyWith(
  nodes: [
    for (final n in data.definition.nodes)
      n.id == nodeId ? n.copyWith(labelEn: labelEn, labelAr: labelAr) : n,
  ],
);

AutomationDefinition canvasNodePatched(
  WorkflowCanvasData data,
  String nodeId,
  AutomationConfigPatch patch,
) => data.definition.copyWith(
  nodes: [
    for (final n in data.definition.nodes)
      n.id == nodeId ? n.copyWith(config: patch.apply(n.config)) : n,
  ],
);

WorkflowCanvasData canvasUndone(WorkflowCanvasData data) => data.copyWith(
  detail: data.detail.withDefinition(data.past.last),
  dirty: true,
  past: data.past.sublist(0, data.past.length - 1),
  future: [data.definition, ...data.future],
  clearPending: true,
  clearResult: true,
);

WorkflowCanvasData canvasRedone(WorkflowCanvasData data) => data.copyWith(
  detail: data.detail.withDefinition(data.future.first),
  dirty: true,
  past: [...data.past, data.definition],
  future: data.future.sublist(1),
  clearPending: true,
  clearResult: true,
);

/// Saves the drawing as the open draft through [repo], busy-flagging
/// the state around it; throws for the screen to sentence.
Future<AutomationDefinitionSave> canvasSave(
  AutomationRepository repo,
  String id,
  WorkflowCanvasData data,
  void Function(WorkflowCanvasData Function(WorkflowCanvasData)) update,
) async {
  update((d) => d.copyWith(busy: true));
  try {
    final saved = await repo.saveDefinition(id, data.definition);
    update(
      (d) => d.copyWith(
        busy: false,
        dirty: false,
        issues: saved.issues,
        savedVersionNo: saved.versionNo,
      ),
    );
    return saved;
  } catch (_) {
    update((d) => d.copyWith(busy: false));
    rethrow;
  }
}

/// The web Publish: save first, then publish that saved version.
Future<AutomationDefinitionSave> canvasPublish(
  AutomationRepository repo,
  String id,
  WorkflowCanvasData data,
  void Function(WorkflowCanvasData Function(WorkflowCanvasData)) update,
) async {
  final saved = await canvasSave(repo, id, data, update);
  update((d) => d.copyWith(busy: true));
  try {
    await repo.publishVersion(id, saved.versionId);
    update((d) => d.copyWith(busy: false, issues: const []));
    return saved;
  } catch (_) {
    update((d) => d.copyWith(busy: false));
    rethrow;
  }
}

/// The drawing plus the inspector's options; options failing never
/// keeps the canvas shut — pickers fall back to current values.
Future<WorkflowCanvasData> canvasLoad(
  AutomationRepository repo,
  String id,
) async {
  final detail = await repo.workflowDetail(id);
  var options = AutomationCanvasOptions.empty;
  var optionsFailed = false;
  try {
    options = await repo.canvasOptions();
  } catch (_) {
    // Pickers fall back to the values already on the cards, and the
    // screen says the options could not be read.
    optionsFailed = true;
  }
  return WorkflowCanvasData.of(
    detail,
    options: options,
    optionsFailed: optionsFailed,
  );
}

/// The patch that leaves the draft note on a card, signed as the web
/// signs it; null when there is nothing to leave.
AutomationConfigPatch? canvasCommentPatch(
  WorkflowCanvasData data,
  String nodeId,
) {
  final body = data.commentDraft.trim();
  final node = data.definition.nodeById(nodeId);
  if (body.isEmpty || node == null) return null;
  final comment = AutomationNodeComment(
    id: 'c-${DateTime.now().millisecondsSinceEpoch}',
    authorId: data.options.meId,
    authorName: data.options.meName,
    body: body.length > 500 ? body.substring(0, 500) : body,
    at: DateTime.now().toUtc().toIso8601String(),
  );
  return AutomationConfigPatch(
    comments: [...node.config.comments, comment]
        .skip(
          node.config.comments.length > 49
              ? node.config.comments.length - 49
              : 0,
        )
        .toList(),
  );
}
