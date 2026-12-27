part of '../cycle_board_screen.dart';

extension _CycleBoardScreenStateParts2 on _CycleBoardScreenState {
  Widget _stage(
    Strings t,
    PayloadDto node,
    List<PayloadDto> edges,
    Map<String, PayloadDto> byId,
  ) {
    final id = _text(node.value('id'));
    final config = (node.value('config') as Map?);
    final condition = (node.value('condition') as Map?);
    final stepNo = (node.number('stepNo'))?.toInt();
    final isSubflow = _text(node.value('kind')) == 'subflow';
    final subflowType = _text(config?['subflowTypeCode']);
    final holder = isSubflow
        ? '${t('canvas.kind.subflow')}${subflowType.isEmpty ? '' : ' · @${Strings.ltr(subflowType)}'}'
        : _text(node.value('ownerName')).isNotEmpty
        ? Strings.iso(_text(node.value('ownerName')))
        : t('roles.${_text(node.value('ownerRole'))}');
    String targetOf(String branch) {
      final edge = edges
          .where((e) => _text(e.value('from')) == id && _text(e.value('branch')) == branch)
          .firstOrNull;
      if (edge == null) return '';
      final to = byId[_text(edge.value('to'))];
      final n = (to?['stepNo'] as num?)?.toInt();
      if (n != null) return t('common.step').replaceAll('{step}', '$n');
      final label = _text(to?['label']);
      return label.isEmpty ? '' : t(label);
    }

    return PageIn(
      child: Padding(
        padding: const EdgeInsets.only(bottom: Tk.s3),
        child: FlowCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      '${stepNo ?? '-'} · $holder',
                      style: flowText(Tk.tMd, w: FontWeight.w600),
                    ),
                  ),
                  if (config?['requiresSignature'] == true)
                    FlowBadge(t('cycleNeedsSignature'), tone: Tone.warning),
                ],
              ),
              const SizedBox(height: Tk.s1),
              Text(
                isSubflow
                    ? t('canvas.subflowHint')
                    : '${t('docadmin.action')}: ${t('docadmin.${_text(config?['actionKind']) == 'receive_and_approve' ? 'receiveApprove' : 'approve'}')}'
                          ' · ${t('docadmin.returnTo')}: ${_text(config?['returnTo']) == 'accounts_admin' ? t('actions.sendToAdmin') : t('actions.returnToWriter')}',
                style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
              ),
              if ((condition != null && condition.isNotEmpty) || isSubflow) ...[
                const SizedBox(height: Tk.s3),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(Tk.s3),
                  decoration: BoxDecoration(
                    color: Palette.surfaceHover,
                    borderRadius: BorderRadius.circular(Tk.rMd),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        isSubflow
                            ? t('canvas.subflowType')
                            : t('canvas.condition'),
                        style: flowText(
                          Tk.tXs,
                          w: FontWeight.w600,
                          color: Palette.muted,
                        ),
                      ),
                      const SizedBox(height: Tk.s1),
                      if (!isSubflow)
                        Text(
                          '${_conditionField(t, _text(condition?['field']))} ${_conditionOp(t, _text(condition?['op']))} ${_text(condition?['value'])}',
                          style: flowText(Tk.tSm, height: 1.5),
                        ),
                      const SizedBox(height: Tk.s2),
                      for (final side in const ['true', 'false'])
                        Padding(
                          padding: const EdgeInsets.only(top: 2),
                          child: Text(
                            // A directional glyph points the way the reader travels, so it mirrors in Arabic.
                            '${isSubflow ? t('canvas.subflowBranch.$side') : t('canvas.branch.$side')} ${t.isAr ? '←' : '→'} ${targetOf(side).isEmpty ? t('canvasBranchNone') : targetOf(side)}',
                            style: flowText(Tk.tXs, height: 1.4),
                          ),
                        ),
                    ],
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
