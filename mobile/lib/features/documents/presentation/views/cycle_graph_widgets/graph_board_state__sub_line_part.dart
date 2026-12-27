part of '../cycle_graph.dart';

extension _GraphBoardStateParts2 on _GraphBoardState {
  String _subLine(CycleGraphNodeData node) {
    final t = widget.t;
    final parts = <String>[];
    if (node.stepNo != null) {
      parts.add(t('flow.stage').replaceAll('{n}', '${node.stepNo}'));
    }
    if (node.state == CycleNodeState.current) {
      final holders = _maps(widget.doc.value('pendingHolders'))
          .map((h) => '${h.value('name') ?? ''}')
          .where((n) => n.isNotEmpty)
          .join(t('detailNameSep'));
      parts.add(
        holders.isEmpty ? _stateLabel(node.state) : Strings.iso(holders),
      );
    } else if (node.state == CycleNodeState.completed && node.stepNo != null) {
      final revision = (widget.doc.number('revision'))?.toInt() ?? 1;
      final decided = _maps(widget.doc.value('steps'))
          .where(
            (s) =>
                (s.number('step_no'))?.toInt() == node.stepNo &&
                (s.number('revision'))?.toInt() == revision &&
                s.value('decision') == 'approved' &&
                s.hasValue('assignee_name'),
          )
          .firstOrNull;
      parts.add(
        decided == null
            ? _stateLabel(node.state)
            : t('flow.approvedByNoDate').replaceAll(
                '{name}',
                Strings.iso('${decided.value('assignee_name')}'),
              ),
      );
    } else {
      parts.add(_stateLabel(node.state));
    }
    return parts.join(' · ');
  }
}
