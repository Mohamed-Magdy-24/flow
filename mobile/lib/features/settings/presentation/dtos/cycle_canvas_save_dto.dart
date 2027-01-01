import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_editor_dto.dart';

/// One wire between canvas nodes, and which branch side it leaves from;
/// a null [branch] is the plain next-stage wire.
class CycleEditorEdgeDto {
  CycleEditorEdgeDto({
    required this.from,
    required this.to,
    required this.branch,
  });

  factory CycleEditorEdgeDto.fromPayload(SettingsPayload edge) =>
      CycleEditorEdgeDto(
        from: edge.stringOr('from'),
        to: edge.stringOr('to'),
        branch: edge.string('branch'),
      );

  String from;
  String to;
  String? branch;

  Object toJson() => {'from': from, 'to': to, 'branch': branch};
}

/// The whole canvas as `PUT /admin/cycles/:id` takes it: every node the
/// board holds (trigger and action cards included, positions and
/// untouched config preserved) and every wire between them. Saving
/// replaces the definition; papers already walking keep their version.
class CycleCanvasSaveDto {
  const CycleCanvasSaveDto({required this.nodes, required this.edges});

  final List<CycleEditorNodeDto> nodes;
  final List<CycleEditorEdgeDto> edges;

  Object toJson() => {
    'nodes': [for (final node in nodes) cycleNodeJson(node)],
    'edges': [for (final edge in edges) edge.toJson()],
  };

  /// Why this canvas cannot save yet, in the reader's keys, mirroring
  /// the refusals the server would answer with: a stage with no
  /// holder, a subflow naming no paper, a nameless card, a branch
  /// condition the engine cannot read, or no stage at all.
  List<CycleEditorIssue> get issues => [
    if (!nodes.any((node) => node.isStage))
      const CycleEditorIssue('', 'canvas.needsStage'),
    if (nodes.length > 80 || edges.length > 200)
      const CycleEditorIssue('', 'canvas.tooManyCards'),
    for (final node in nodes) ..._issuesOf(node),
  ];

  List<CycleEditorIssue> _issuesOf(CycleEditorNodeDto node) {
    final condition = node.condition;
    return [
      if (node.label.trim().isEmpty)
        CycleEditorIssue(node.id, 'canvas.nodeNeedsLabel'),
      if (node.label.trim().length > 80)
        CycleEditorIssue(node.id, 'canvas.nodeLabelTooLong'),
      if (node.isApproval && !node.hasHolder)
        CycleEditorIssue(
          node.id,
          'canvas.validation.noHolder',
          isWarning: true,
        ),
      if (node.isSubflow && node.subflowTypeCode.isEmpty)
        CycleEditorIssue(node.id, 'canvas.subflowNeedsType'),
      if (node.ownerIsPerson && node.approvalQuorum > 1)
        CycleEditorIssue(node.id, 'canvas.quorumPerson'),
      if (condition != null && !condition.isValid)
        CycleEditorIssue(node.id, 'canvas.conditionInvalid'),
    ];
  }
}

/// One reason the canvas cannot save: the card it belongs to (empty
/// for the board itself) and the sentence key that names it. The card
/// label fills the sentence's `{label}` where it has one.
class CycleEditorIssue {
  const CycleEditorIssue(
    this.nodeId,
    this.messageKey, {
    this.isWarning = false,
  });

  final String nodeId;
  final String messageKey;

  /// A warning (no holder yet, unreachable) marks the card amber; an
  /// error marks it red, as the web live check colours its lines.
  final bool isWarning;
}

/// One node as the save endpoint takes it; see [CycleEditorNodeDto]
/// for which config keys are rewritten and which ride through.
Object cycleNodeJson(CycleEditorNodeDto node) {
  final config = node.preservedConfig.toJson();
  void overlay(String key, Object? value) {
    if (!node.touchedConfig.contains(key) && !config.containsKey(key)) return;
    if (value == null) {
      config.remove(key);
    } else {
      config[key] = value;
    }
  }

  // The paper a start card raises, written only when the editor touched it.
  overlay('documentTypeCode', node.paperTypeCode.isEmpty ? null : node.paperTypeCode);
  overlay('resolver', node.resolver);
  overlay('roleCode', null);
  overlay('actionKind', node.actionKind);
  overlay('returnTo', node.returnTo);
  overlay('requiresSignature', node.requiresSignature);
  overlay('approvalQuorum', node.approvalQuorum);
  overlay(
    'subflowTypeCode',
    node.subflowTypeCode.isEmpty ? null : node.subflowTypeCode,
  );
  overlay('spawns', [
    for (final spawn in node.spawns)
      if (spawn.typeCode.isNotEmpty) spawn.toJson(),
  ]);
  overlay('stagePermissions', node.stagePermissions.toJson());
  // Comments ride through untouched unless one was added here.
  if (node.touchedConfig.contains('comments')) {
    overlay('comments', [
      for (final comment in node.comments) comment.toJson(),
    ]);
  }
  return {
    'id': node.id,
    'kind': node.kind,
    'label': node.label.trim(),
    'icon': node.icon.isEmpty ? node.kind : node.icon,
    'posX': node.posX,
    'posY': node.posY,
    // A subflow stage is held by nobody; the linked paper decides it.
    'ownerKind': node.isSubflow ? 'none' : node.ownerKind,
    'ownerUserId': node.isSubflow ? null : node.ownerUserId,
    'ownerRole': node.isSubflow ? null : node.ownerRole,
    'stepNo': node.stepNo,
    'config': config,
    'condition': node.condition?.toJson(),
  };
}
