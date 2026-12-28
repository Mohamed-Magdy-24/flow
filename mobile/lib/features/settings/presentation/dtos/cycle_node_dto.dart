import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_branch_dto.dart';

/// One canvas node as stored, parsed once from the cycle answer.
/// The board's nodes by id, for resolving a wire's target.
final class CycleNodeIndex {
  const CycleNodeIndex([this._byId = const {}]);

  factory CycleNodeIndex.of(Iterable<CycleNodeDto> nodes) =>
      CycleNodeIndex({for (final node in nodes) node.id: node});

  final Map<String, CycleNodeDto> _byId;

  CycleNodeDto? operator [](String id) => _byId[id];
}

class CycleNodeDto {
  const CycleNodeDto({
    required this.id,
    required this.kind,
    required this.stepNo,
    required this.ownerName,
    required this.ownerRole,
    this.ownerUserId,
    required this.label,
    required this.subflowTypeCode,
    required this.requiresSignature,
    required this.approvalQuorum,
    required this.actionKind,
    required this.returnTo,
    required this.condition,
    required this.comments,
    this.viewRoleCodes = const [],
    this.editRoleCodes = const [],
    this.viewPeopleCount = 0,
    this.editPeopleCount = 0,
  });

  factory CycleNodeDto.fromPayload(SettingsPayload node) {
    final config = node.dto('config');
    final condition = node.value('condition');
    return CycleNodeDto(
      id: node.stringOr('id'),
      kind: node.string('kind'),
      stepNo: node.integer('stepNo'),
      ownerName: node.stringOr('ownerName'),
      ownerRole: node.stringOr('ownerRole'),
      ownerUserId: node.string('ownerUserId'),
      label: node.stringOr('label'),
      subflowTypeCode: config.stringOr('subflowTypeCode'),
      requiresSignature: config.value('requiresSignature') == true,
      approvalQuorum: config.integer('approvalQuorum') ?? 1,
      actionKind: config.stringOr('actionKind'),
      returnTo: config.stringOr('returnTo'),
      condition: condition is Map && condition.isNotEmpty
          ? CycleConditionDto.fromPayload(node.dto('condition'))
          : null,
      // Node comments (#8) ride in the node config through every save.
      comments: [
        for (final comment in config.list('comments'))
          if (comment.stringOr('body').isNotEmpty)
            '${comment.stringOr('authorName')}: ${comment.stringOr('body')}',
      ],
      // Stage permission matrix (#41): roles by code, people by count — the
      // board reads who may view/edit beyond the holder; editing is on web.
      viewRoleCodes: config.dto('stagePermissions').strings('viewRoleCodes'),
      editRoleCodes: config.dto('stagePermissions').strings('editRoleCodes'),
      viewPeopleCount: config
          .dto('stagePermissions')
          .rawList('viewUserIds')
          .length,
      editPeopleCount: config
          .dto('stagePermissions')
          .rawList('editUserIds')
          .length,
    );
  }

  final String id;
  final String? kind;
  final int? stepNo;
  final String ownerName;
  final String ownerRole;
  final String? ownerUserId;
  final String label;
  final String subflowTypeCode;
  final bool requiresSignature;
  final int approvalQuorum;
  final String actionKind;
  final String returnTo;
  final CycleConditionDto? condition;
  final List<String> comments;
  final List<String> viewRoleCodes;
  final List<String> editRoleCodes;
  final int viewPeopleCount;
  final int editPeopleCount;
}

/// One wire between canvas nodes, and which branch side it leaves from.
class CycleEdgeDto {
  const CycleEdgeDto({
    required this.from,
    required this.to,
    required this.branch,
  });

  factory CycleEdgeDto.fromPayload(SettingsPayload edge) => CycleEdgeDto(
    from: edge.stringOr('from'),
    to: edge.stringOr('to'),
    branch: edge.stringOr('branch'),
  );

  final String from;
  final String to;
  final String branch;
}
