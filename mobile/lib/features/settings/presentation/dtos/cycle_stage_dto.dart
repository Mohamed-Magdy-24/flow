import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_branch_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_node_dto.dart';

export 'package:flow_mobile/features/settings/presentation/dtos/cycle_node_dto.dart';

/// The stage kinds the board prints; other nodes are wiring, not stages.
enum CycleStageKind {
  approval('approval'),
  subflow('subflow');

  const CycleStageKind(this.wire);

  final String wire;

  static CycleStageKind? fromWire(String? wire) {
    for (final kind in values) {
      if (kind.wire == wire) return kind;
    }
    return null;
  }
}

/// One stage on the board: who holds it, what it decides, whether it needs
/// a signature, where a return goes, and each branch with its condition.
class CycleStageDto {
  const CycleStageDto({
    required this.nodeId,
    required this.stepNo,
    required this.kind,
    required this.ownerName,
    required this.ownerRole,
    this.ownerUserId,
    required this.subflowTypeCode,
    required this.requiresSignature,
    required this.approvalQuorum,
    required this.actionKind,
    required this.returnTo,
    required this.condition,
    required this.branches,
    this.comments = const [],
    this.viewRoleCodes = const [],
    this.editRoleCodes = const [],
    this.viewPeopleCount = 0,
    this.editPeopleCount = 0,
  });

  factory CycleStageDto.fromNode(
    CycleNodeDto node, {
    required List<CycleEdgeDto> edges,
    required CycleNodeIndex byId,
  }) => CycleStageDto(
    nodeId: node.id,
    stepNo: node.stepNo,
    kind: CycleStageKind.fromWire(node.kind)!,
    ownerName: node.ownerName,
    ownerRole: node.ownerRole,
    ownerUserId: node.ownerUserId,
    subflowTypeCode: node.subflowTypeCode,
    requiresSignature: node.requiresSignature,
    approvalQuorum: node.approvalQuorum,
    actionKind: node.actionKind,
    returnTo: node.returnTo,
    condition: node.condition,
    branches: [
      for (final side in CycleBranchSide.values)
        _branch(side, id: node.id, edges: edges, byId: byId),
    ],
    comments: node.comments,
    viewRoleCodes: node.viewRoleCodes,
    editRoleCodes: node.editRoleCodes,
    viewPeopleCount: node.viewPeopleCount,
    editPeopleCount: node.editPeopleCount,
  );

  static CycleBranchDto _branch(
    CycleBranchSide side, {
    required String id,
    required List<CycleEdgeDto> edges,
    required CycleNodeIndex byId,
  }) {
    final edge = edges
        .where((edge) => edge.from == id && edge.branch == side.wire)
        .firstOrNull;
    final target = edge == null ? null : byId[edge.to];
    return CycleBranchDto(
      side: side,
      targetStepNo: target?.stepNo,
      targetLabelKey: target?.label ?? '',
    );
  }

  final String nodeId;
  final int? stepNo;
  final CycleStageKind kind;
  final String ownerName;
  final String ownerRole;
  final String? ownerUserId;
  final String subflowTypeCode;
  final bool requiresSignature;
  final int approvalQuorum;
  final String actionKind;
  final String returnTo;
  final CycleConditionDto? condition;
  final List<CycleBranchDto> branches;
  final List<String> comments;
  final List<String> viewRoleCodes;
  final List<String> editRoleCodes;
  final int viewPeopleCount;
  final int editPeopleCount;

  bool get hasStagePermissions =>
      viewRoleCodes.isNotEmpty ||
      editRoleCodes.isNotEmpty ||
      viewPeopleCount > 0 ||
      editPeopleCount > 0;

  /// Matrix lines for the stage card (#41), in the reader's language.
  List<String> stagePermissionLines(Strings strings) => [
    if (viewRoleCodes.isNotEmpty)
      strings('stageViewRoles').replaceAll(
        '{roles}',
        viewRoleCodes.map((role) => strings('roles.$role')).join(', '),
      ),
    if (editRoleCodes.isNotEmpty)
      strings('stageEditRoles').replaceAll(
        '{roles}',
        editRoleCodes.map((role) => strings('roles.$role')).join(', '),
      ),
    if (viewPeopleCount > 0)
      strings('stageViewPeople')
          .replaceAll('{count}', Strings.ltr('$viewPeopleCount')),
    if (editPeopleCount > 0)
      strings('stageEditPeople')
          .replaceAll('{count}', Strings.ltr('$editPeopleCount')),
  ];

  bool get isSubflow => kind == CycleStageKind.subflow;

  /// The owner's initials for the avatar disc, as the web node draws
  /// them; a role-held stage initials its role code.
  String get ownerInitials {
    final source = ownerName.isNotEmpty ? ownerName : ownerRole;
    final parts = source
        .split(RegExp(r'[\s_]+'))
        .where((part) => part.isNotEmpty)
        .toList();
    if (parts.isEmpty) return '?';
    return parts.take(2).map((part) => part[0].toUpperCase()).join();
  }

  /// The branch box shows for a condition or a subflow, not for a plain
  /// approval stage.
  bool get showsBranches => condition != null || isSubflow;

  String holderLabel(Strings strings) {
    if (isSubflow) {
      final type = subflowTypeCode.isEmpty
          ? ''
          : ' · @${Strings.ltr(subflowTypeCode)}';
      return '${strings('canvas.kind.subflow')}$type';
    }
    if (ownerName.isNotEmpty) return Strings.iso(ownerName);
    return strings('roles.$ownerRole');
  }

  String headingFor(Strings strings) =>
      '${stepNo ?? '-'} · ${holderLabel(strings)}';

  String detailLabel(Strings strings) {
    if (isSubflow) return strings('canvas.subflowHint');
    final action = actionKind == 'receive_and_approve'
        ? 'receiveApprove'
        : 'approve';
    final returned = returnTo == 'accounts_admin'
        ? strings('actions.sendToAdmin')
        : strings('actions.returnToWriter');
    final quorum = approvalQuorum > 1
        ? ' · ${strings('quorumNeeded').replaceAll('{required}', Strings.ltr('$approvalQuorum'))}'
        : '';
    return '${strings('docadmin.action')}: ${strings('docadmin.$action')}'
        ' · ${strings('docadmin.returnTo')}: $returned$quorum';
  }

  String get branchBoxTitleKey =>
      isSubflow ? 'canvas.subflowType' : 'canvas.condition';
}
