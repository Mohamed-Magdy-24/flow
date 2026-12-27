import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_branch_dto.dart';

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
    required this.stepNo,
    required this.kind,
    required this.ownerName,
    required this.ownerRole,
    required this.subflowTypeCode,
    required this.requiresSignature,
    required this.approvalQuorum,
    required this.actionKind,
    required this.returnTo,
    required this.condition,
    required this.branches,
    this.comments = const [],
  });

  factory CycleStageDto.fromNode(
    PayloadDto node, {
    required List<PayloadDto> edges,
    required Map<String, PayloadDto> byId,
  }) {
    final id = node.stringOr('id');
    final config = node.dto('config');
    final condition = node.value('condition');
    return CycleStageDto(
      stepNo: node.integer('stepNo'),
      kind: CycleStageKind.fromWire(node.string('kind'))!,
      ownerName: node.stringOr('ownerName'),
      ownerRole: node.stringOr('ownerRole'),
      subflowTypeCode: config.stringOr('subflowTypeCode'),
      requiresSignature: config.value('requiresSignature') == true,
      approvalQuorum: config.integer('approvalQuorum') ?? 1,
      actionKind: config.stringOr('actionKind'),
      returnTo: config.stringOr('returnTo'),
      condition: condition is Map && condition.isNotEmpty
          ? CycleConditionDto.fromPayload(node.dto('condition'))
          : null,
      branches: [
        for (final side in CycleBranchSide.values)
          _branch(side, id: id, edges: edges, byId: byId),
      ],
      // Node comments (#8) ride in the node config through every save.
      comments: [
        for (final comment in config.list('comments'))
          if (comment.stringOr('body').isNotEmpty)
            '${comment.stringOr('authorName')}: ${comment.stringOr('body')}',
      ],
    );
  }

  static CycleBranchDto _branch(
    CycleBranchSide side, {
    required String id,
    required List<PayloadDto> edges,
    required Map<String, PayloadDto> byId,
  }) {
    final edge = edges
        .where(
          (edge) =>
              edge.stringOr('from') == id &&
              edge.stringOr('branch') == side.wire,
        )
        .firstOrNull;
    final target = edge == null ? null : byId[edge.stringOr('to')];
    return CycleBranchDto(
      side: side,
      targetStepNo: target?.integer('stepNo'),
      targetLabelKey: target?.stringOr('label') ?? '',
    );
  }

  final int? stepNo;
  final CycleStageKind kind;
  final String ownerName;
  final String ownerRole;
  final String subflowTypeCode;
  final bool requiresSignature;
  final int approvalQuorum;
  final String actionKind;
  final String returnTo;
  final CycleConditionDto? condition;
  final List<CycleBranchDto> branches;
  final List<String> comments;

  bool get isSubflow => kind == CycleStageKind.subflow;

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
