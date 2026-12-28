import 'package:flutter/widgets.dart' show TransformationController;
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/automation/domain/automation_canvas_editing.dart';
import 'package:flow_mobile/features/automation/domain/automation_simulation.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_canvas_options.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_config_patch.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_definition.dart';
import 'package:flow_mobile/features/automation/domain/repositories/automation_repository.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_canvas_data.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_canvas_data_ops.dart';

export 'package:flow_mobile/features/automation/presentation/cubit/automation_canvas_data.dart';

/// One workflow's canvas, edited as on the web.
class WorkflowCanvasCubit extends ResourceCubit<WorkflowCanvasData> {
  WorkflowCanvasCubit(this._repo, this.id) : super(() => canvasLoad(_repo, id));
  final AutomationRepository _repo;
  final String id;
  int _lastEditAt = 0;
  final TransformationController boardController = TransformationController();
  @override
  Future<void> close() {
    boardController.dispose();
    return super.close();
  }

  void setDragging(bool dragging) =>
      _update((d) => d.copyWith(dragging: dragging));
  void toggleExpanded() => _update((d) => d.copyWith(expanded: !d.expanded));
  WorkflowCanvasData? get _data {
    final current = state;
    return current is ResourceLoaded<WorkflowCanvasData> ? current.data : null;
  }

  void _emit(WorkflowCanvasData data) {
    if (!isClosed) emit(ResourceLoaded(data));
  }

  void _update(WorkflowCanvasData Function(WorkflowCanvasData) change) {
    final data = _data;
    if (data != null) _emit(change(data));
  }

  void _edit(
    AutomationDefinition next, {
    bool structural = false,
    String? select,
    bool clearSelection = false,
  }) {
    final data = _data;
    if (data == null) return;
    final edited = canvasEdited(
      data,
      next,
      lastEditAt: _lastEditAt,
      structural: structural,
      select: select,
      clearSelection: clearSelection,
    );
    _lastEditAt = edited.lastEditAt;
    _emit(edited.data);
  }

  AutomationConnectResult? select(String nodeId) {
    final data = _data;
    if (data == null) return null;
    final pending = data.pending;
    if (pending != null && pending.from != nodeId) {
      final result = automationConnect(
        data.definition,
        from: pending.from,
        to: nodeId,
        side: pending.side,
      );
      _update((d) => d.copyWith(clearPending: true));
      if (result.definition case final next?) {
        _edit(next, structural: true, select: nodeId);
      }
      return result;
    }
    _update(
      (d) => d.selectedNodeId == nodeId
          ? d.copyWith(clearSelection: true, clearPending: true)
          : d.copyWith(selectedNodeId: nodeId),
    );
    return null;
  }

  void _editWith(
    AutomationDefinition Function(WorkflowCanvasData) change, {
    bool structural = false,
  }) {
    final data = _data;
    if (data != null) _edit(change(data), structural: structural);
  }

  void addNode(
    String kind, {
    required String labelEn,
    required String labelAr,
  }) {
    final data = _data;
    if (data == null) return;
    final next = automationAddNode(
      data.definition,
      kind,
      labelEn: labelEn,
      labelAr: labelAr,
    );
    _edit(next, structural: true, select: next.nodes.last.id);
  }

  void removeNode(String nodeId) {
    final data = _data;
    if (data == null) return;
    _edit(
      automationRemoveNode(data.definition, nodeId),
      structural: true,
      clearSelection: data.selectedNodeId == nodeId,
    );
  }

  void removeEdge(int index) => _editWith(
    (d) => automationRemoveEdge(d.definition, index),
    structural: true,
  );

  void armConnect(String from, String? side) => _update(
    (d) => d.copyWith(
      pending: AutomationPendingConnect(from: from, side: side),
      selectedNodeId: from,
    ),
  );

  void cancelConnect() => _update((d) => d.copyWith(clearPending: true));

  void moveNode(String nodeId, double dx, double dy) =>
      _editWith((d) => canvasNodeMoved(d, nodeId, dx, dy));

  void renameNode(String nodeId, {String? labelEn, String? labelAr}) =>
      _editWith(
        (d) => canvasNodeRenamed(d, nodeId, labelEn: labelEn, labelAr: labelAr),
      );

  void patchConfig(String nodeId, AutomationConfigPatch patch) =>
      _editWith((d) => canvasNodePatched(d, nodeId, patch));

  void setCommentDraft(String value) =>
      _update((d) => d.copyWith(commentDraft: value));

  void addComment(String nodeId) {
    final data = _data;
    final patch = data == null ? null : canvasCommentPatch(data, nodeId);
    if (patch == null) return;
    patchConfig(nodeId, patch);
    _update((d) => d.copyWith(commentDraft: ''));
  }

  void tidy() =>
      _editWith((d) => automationTidy(d.definition), structural: true);

  void undo() {
    final data = _data;
    if (data == null || data.past.isEmpty) return;
    _lastEditAt = 0;
    _emit(canvasUndone(data));
  }

  void redo() {
    final data = _data;
    if (data == null || data.future.isEmpty) return;
    _lastEditAt = 0;
    _emit(canvasRedone(data));
  }

  void setInput(String field, String value) => _update(
    (data) => data.copyWith(
      inputs: [
        for (final input in data.inputs)
          input.field == field ? input.withValue(value) : input,
      ],
    ),
  );

  void runSimulation() => _update(
    (data) =>
        data.copyWith(result: simulateAutomation(data.definition, data.inputs)),
  );

  void clearSimulation() => _update((data) => data.copyWith(clearResult: true));

  WorkflowCanvasData get _requireData =>
      _data ?? (throw StateError('canvas not loaded'));

  Future<AutomationDefinitionSave> save() =>
      canvasSave(_repo, id, _requireData, _update);

  Future<AutomationDefinitionSave> publish() =>
      canvasPublish(_repo, id, _requireData, _update);
}
