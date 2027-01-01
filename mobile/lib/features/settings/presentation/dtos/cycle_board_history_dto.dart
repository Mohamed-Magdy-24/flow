import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';

/// Tidy (#6), board snapshots and undo history (#5) for the phone's
/// cycle board, mirroring the web canvas geometry and history stack.

/// Tidy (#6): the web auto-layout — follow the wires from the start,
/// then lay the rest out left to right in rows. Positions only; the
/// definition (and every wire) is untouched.
void tidyCycleBoard(CycleBoardDto board) {
  if (board.nodes.isEmpty) return;
  final pointedAt = {for (final edge in board.edges) edge.to};
  var cursor =
      (board.nodes.where((node) => node.isTrigger).firstOrNull ??
              board.nodes
                  .where((node) => !pointedAt.contains(node.id))
                  .firstOrNull ??
              board.nodes.first)
          .id;
  final ordered = <CycleEditorNodeDto>[];
  final seen = <String>{};
  while (seen.add(cursor)) {
    final node = board.nodeById(cursor);
    if (node == null) break;
    ordered.add(node);
    final next = board.edges.where((edge) => edge.from == cursor).lastOrNull;
    if (next == null) break;
    cursor = next.to;
  }
  final rest = board.nodes.where((node) => !seen.contains(node.id)).toList()
    ..sort((a, b) => a.posX.compareTo(b.posX));
  ordered.addAll(rest);
  final rows = (ordered.length / 4).ceil().clamp(1, ordered.length);
  final perRow = (ordered.length / rows).ceil();
  for (var i = 0; i < ordered.length; i++) {
    ordered[i].posX = 40 + (i % perRow) * 340;
    ordered[i].posY = 40 + (i ~/ perRow) * 200;
  }
}

/// A deep copy of the board for undo snapshots: every typed field,
/// spawns, matrix, comments and touched-config marks, so restoring a
/// snapshot saves exactly what that board would have saved.
CycleBoardDto cloneCycleBoard(CycleBoardDto board) => CycleBoardDto(
  id: board.id,
  docTypeCode: board.docTypeCode,
  nodes: [for (final node in board.nodes) _cloneNode(node)],
  edges: [
    for (final edge in board.edges)
      CycleEditorEdgeDto(from: edge.from, to: edge.to, branch: edge.branch),
  ],
);

CycleEditorNodeDto _cloneNode(CycleEditorNodeDto node) {
  final copy = CycleEditorNodeDto(
    id: node.id,
    kind: node.kind,
    label: node.label,
    icon: node.icon,
    posX: node.posX,
    posY: node.posY,
    ownerKind: node.ownerKind,
    ownerUserId: node.ownerUserId,
    ownerName: node.ownerName,
    ownerRole: node.ownerRole,
    stepNo: node.stepNo,
    resolver: node.resolver,
    actionKind: node.actionKind,
    returnTo: node.returnTo,
    requiresSignature: node.requiresSignature,
    approvalQuorum: node.approvalQuorum,
    subflowTypeCode: node.subflowTypeCode,
    paperTypeCode: node.paperTypeCode,
    spawns: [
      for (final spawn in node.spawns)
        CycleSpawnDto(typeCode: spawn.typeCode, required: spawn.required),
    ],
    stagePermissions: CycleStagePermissionsDto(
      viewRoleCodes: [...node.stagePermissions.viewRoleCodes],
      editRoleCodes: [...node.stagePermissions.editRoleCodes],
      viewUserIds: [...node.stagePermissions.viewUserIds],
      editUserIds: [...node.stagePermissions.editUserIds],
    ),
    condition: node.condition,
    comments: [...node.comments],
    grantStepId: node.grantStepId,
    grantRoleCode: node.grantRoleCode,
    grantPersonNames: [...node.grantPersonNames],
    preservedConfig: node.preservedConfig,
  );
  copy.touchedConfig.addAll(node.touchedConfig);
  return copy;
}

/// Undo / redo (#5): a bounded stack of whole boards, as on the web.
/// Repeated edits to the same card inside a short window (typing a
/// name) coalesce into one step; a structural change always steps.
class CycleBoardHistoryDto {
  final List<CycleBoardDto> _past = [];
  final List<CycleBoardDto> _future = [];
  String _lastKey = '';
  int _lastAt = 0;

  bool get canUndo => _past.isNotEmpty;
  bool get canRedo => _future.isNotEmpty;

  void record(CycleBoardDto before, {String key = ''}) {
    final now = DateTime.now().millisecondsSinceEpoch;
    final coalesce = key.isNotEmpty && key == _lastKey && now - _lastAt < 600;
    _lastKey = key;
    _lastAt = now;
    _future.clear();
    if (coalesce && _past.isNotEmpty) return;
    _past.add(cloneCycleBoard(before));
    if (_past.length > 50) _past.removeAt(0);
  }

  CycleBoardDto? undo(CycleBoardDto current) {
    if (_past.isEmpty) return null;
    _future.insert(0, cloneCycleBoard(current));
    _lastKey = '';
    return _past.removeLast();
  }

  CycleBoardDto? redo(CycleBoardDto current) {
    if (_future.isEmpty) return null;
    _past.add(cloneCycleBoard(current));
    _lastKey = '';
    return _future.removeAt(0);
  }

  void clear() {
    _past.clear();
    _future.clear();
    _lastKey = '';
  }
}
