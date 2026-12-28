import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_branch_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_canvas_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_canvas_save_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_editor_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_stage_dto.dart';

export 'package:flow_mobile/features/settings/presentation/dtos/cycle_canvas_save_dto.dart';
export 'package:flow_mobile/features/settings/presentation/dtos/cycle_editor_dto.dart';
export 'package:flow_mobile/features/settings/presentation/dtos/cycle_canvas_dto.dart';

/// The cycle that runs one document type: every card and wire the web
/// board holds, the stages in order for reading, and the same nodes as
/// an editable definition the phone saves back through the cycle
/// endpoint. Editing a node here is what the stage cards then read.
class CycleBoardDto {
  const CycleBoardDto({
    required this.id,
    required this.docTypeCode,
    required this.nodes,
    required this.edges,
  });

  /// The cycle the type points at, or the one built on its code; null
  /// when no cycle runs this type yet.
  static CycleBoardDto? fromCycles(
    List<CycleCanvasDto> cycles, {
    required String typeCode,
  }) {
    final mine = cycles.where(
      (cycle) =>
          cycle.docTypeCode == typeCode ||
          cycle.code == typeCode ||
          cycle.code.startsWith('${typeCode}_'),
    );
    return mine.isEmpty ? null : mine.first.board;
  }

  factory CycleBoardDto.fromCanvas(
    SettingsPayload canvas, {
    String docTypeCode = '',
  }) => CycleBoardDto(
    id: canvas.stringOr('id'),
    docTypeCode: docTypeCode.isEmpty
        ? canvas.stringOr('docTypeCode')
        : docTypeCode,
    nodes: [
      for (final node in canvas.list('nodes'))
        CycleEditorNodeDto.fromPayload(node),
    ],
    edges: [
      for (final edge in canvas.list('edges'))
        CycleEditorEdgeDto.fromPayload(edge),
    ],
  );

  final String id;
  final String docTypeCode;
  final List<CycleEditorNodeDto> nodes;
  final List<CycleEditorEdgeDto> edges;

  bool get hasVersions => id.isNotEmpty;

  CycleEditorNodeDto? nodeById(String nodeId) =>
      nodes.where((node) => node.id == nodeId).firstOrNull;

  /// The approval and subflow cards, in stage order, as they read now.
  List<CycleStageDto> get stages {
    final stageNodes = nodes.where((node) => node.isStage).toList()
      ..sort((a, b) => (a.stepNo ?? 999).compareTo(b.stepNo ?? 999));
    return [for (final node in stageNodes) _stageOf(node)];
  }

  /// Trigger and action cards: not stages, but part of the definition
  /// the web inspector edits, so the phone lists them for editing too.
  List<CycleEditorNodeDto> get otherNodes => [
    for (final node in nodes)
      if (!node.isStage) node,
  ];

  CycleCanvasSaveDto get saveDto =>
      CycleCanvasSaveDto(nodes: nodes, edges: edges);

  /// Where one branch side of [nodeId] leads, or null for nowhere.
  String? branchTarget(String nodeId, CycleBranchSide side) => edges
      .where((edge) => edge.from == nodeId && edge.branch == side.wire)
      .map((edge) => edge.to)
      .firstOrNull;

  /// The plain next-stage wire out of [nodeId], when it has one.
  String? plainTarget(String nodeId) => edges
      .where((edge) => edge.from == nodeId && edge.branch == null)
      .map((edge) => edge.to)
      .firstOrNull;

  /// A card's name as the reader sees it: a role code or catalogue key
  /// label reads in their language, a written name reads as written.
  String labelOf(CycleEditorNodeDto node, Strings strings) {
    if (node.ownerRole != null && node.label == node.ownerRole) {
      return strings('roles.${node.label}');
    }
    final translated = strings(node.label);
    return translated == node.label ? node.label : translated;
  }

  CycleStageDto _stageOf(CycleEditorNodeDto node) {
    final matrix = node.stagePermissions;
    return CycleStageDto(
      nodeId: node.id,
      stepNo: node.stepNo,
      kind: CycleStageKind.fromWire(node.kind)!,
      ownerName: node.ownerName ?? '',
      ownerRole: node.ownerRole ?? '',
      ownerUserId: node.ownerUserId,
      subflowTypeCode: node.subflowTypeCode,
      requiresSignature: node.requiresSignature,
      approvalQuorum: node.approvalQuorum,
      actionKind: node.actionKind,
      returnTo: node.returnTo,
      condition: node.condition,
      branches: [
        for (final side in CycleBranchSide.values) _branch(node, side),
      ],
      comments: [
        for (final comment in node.comments)
          '${comment.authorName}: ${comment.body}',
      ],
      viewRoleCodes: matrix.viewRoleCodes,
      editRoleCodes: matrix.editRoleCodes,
      viewPeopleCount: matrix.viewUserIds.length,
      editPeopleCount: matrix.editUserIds.length,
    );
  }

  CycleBranchDto _branch(CycleEditorNodeDto node, CycleBranchSide side) {
    final targetId = branchTarget(node.id, side);
    final target = targetId == null ? null : nodeById(targetId);
    return CycleBranchDto(
      side: side,
      targetStepNo: target?.stepNo,
      targetLabelKey: target?.label ?? '',
    );
  }
}

/// One saved version of a cycle, and whether it can be rolled back to.
class CycleVersionDto {
  const CycleVersionDto({required this.version, required this.state});

  factory CycleVersionDto.fromPayload(SettingsPayload payload) =>
      CycleVersionDto(
        version: payload.integer('version') ?? 0,
        state: payload.string('state'),
      );

  static List<CycleVersionDto> listFromPayload(SettingsPayload payload) => [
    for (final item in payload.list('items')) CycleVersionDto.fromPayload(item),
  ];

  final int version;
  final String? state;

  bool get isPublished => state == 'published';

  String get label => 'v$version $state';
}
