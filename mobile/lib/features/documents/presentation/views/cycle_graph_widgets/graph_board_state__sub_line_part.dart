part of '../cycle_graph.dart';

extension _GraphBoardStateParts2 on _GraphBoardState {
  String _subLine(CycleGraphNodeData node) {
    final t = widget.t;
    final parts = <String>[];
    if (node.stepNo != null) {
      parts.add(t('flow.stage').replaceAll('{n}', '${node.stepNo}'));
    }
    if (node.state == CycleNodeState.current) {
      final holders = _maps(widget.doc['pendingHolders'])
          .map((h) => '${h['name'] ?? ''}')
          .where((n) => n.isNotEmpty)
          .join(t('detailNameSep'));
      parts.add(
        holders.isEmpty ? _stateLabel(node.state) : Strings.iso(holders),
      );
    } else if (node.state == CycleNodeState.completed && node.stepNo != null) {
      final revision = (widget.doc['revision'] as num?)?.toInt() ?? 1;
      final decided = _maps(widget.doc['steps'])
          .where(
            (s) =>
                (s['step_no'] as num?)?.toInt() == node.stepNo &&
                (s['revision'] as num?)?.toInt() == revision &&
                s['decision'] == 'approved' &&
                s['assignee_name'] != null,
          )
          .firstOrNull;
      parts.add(
        decided == null
            ? _stateLabel(node.state)
            : t('flow.approvedByNoDate').replaceAll(
                '{name}',
                Strings.iso('${decided['assignee_name']}'),
              ),
      );
    } else {
      parts.add(_stateLabel(node.state));
    }
    return parts.join(' · ');
  }
}
