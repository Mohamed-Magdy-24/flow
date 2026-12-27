part of '../document_sections.dart';

extension _TimelineSectionParts2 on TimelineSection {
  Widget _buildImpl(BuildContext context) {
    final decided = _maps(doc.value('steps'))
        .where((s) => s.hasValue('decision'))
        .toList();
    final pending = doc.value('status') == 'IN_REVIEW' && doc.hasValue('currentStep')
        ? [
            <String, dynamic>{
              'step_no': doc.value('currentStep'),
              'revision': doc.value('revision'),
              'decision': null,
              'comment': null,
              'decided_at': null,
              'assignee_name': _maps(doc.value('pendingHolders'))
                  .map((h) => Strings.iso('${h.value('name')}'))
                  .join(t('detailNameSep')),
              'signed': false,
            },
          ]
        : <PayloadDto>[];
    final rows = [...decided, ...pending];
    if (rows.isEmpty) {
      return _Section(t('detailTabsTimeline'), LucideIcons.history, [
        Text(
          t('detailTimelineEmpty'),
          style: flowText(Tk.tSm, color: Palette.muted),
        ),
      ]);
    }
    return _Section(t('detailTabsTimeline'), LucideIcons.history, [
      for (final r in rows)
        Padding(
          padding: const EdgeInsets.only(bottom: Tk.s3),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Text(
                    Strings.ltr('${r.value('step_no')} · '),
                    style: flowText(Tk.tSm, w: FontWeight.w600),
                  ),
                  Expanded(
                    child: Text(
                      _role((PayloadDto.fromJson(r).number('step_no')!).toInt()),
                      style: flowText(Tk.tSm, w: FontWeight.w600),
                    ),
                  ),
                  FlowBadge(
                    !PayloadDto.fromJson(r).hasValue('decision')
                        ? t('detailPendingDecision')
                        : t('detailDecision.${r.value('decision')}'),
                    tone: !PayloadDto.fromJson(r).hasValue('decision') ? Tone.neutral : Tone.success,
                  ),
                ],
              ),
              const SizedBox(height: Tk.s1),
              Text(
                !PayloadDto.fromJson(r).hasValue('decision')
                    ? (!PayloadDto.fromJson(r).hasValue('assignee_name') ||
                              '${r.value('assignee_name')}'.isEmpty
                          ? t('detailNoHolder')
                          : t('detailWaitingFor')
                                .replaceAll('{names}', '${r.value('assignee_name')}'))
                    : '${r.value('assignee_name') ?? ''}',
                style: flowText(Tk.tSm, color: Palette.muted),
              ),
              if (PayloadDto.fromJson(r).hasValue('decided_at'))
                Text(
                  formatTimestamp('${r.value('decided_at')}', isAr: t.isAr),
                  textDirection: TextDirection.ltr,
                  style: flowText(Tk.tXs, color: Palette.subtle),
                ),
              if (PayloadDto.fromJson(r).hasValue('comment') && '${r.value('comment')}'.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: Tk.s1),
                  child: Text(
                    '${r.value('comment')}',
                    style: flowText(Tk.tSm, height: 1.5),
                  ),
                ),
              if (PayloadDto.fromJson(r).boolean('signed') == true)
                Padding(
                  padding: const EdgeInsets.only(top: Tk.s2),
                  child: FutureBuilder<List<int>?>(
                    future: signature(
                      (PayloadDto.fromJson(r).number('step_no')!).toInt(),
                      (PayloadDto.fromJson(r).number('revision'))?.toInt() ?? 1,
                    ),
                    builder: (context, snap) {
                      final bytes = snap.data;
                      if (bytes == null || bytes.isEmpty) {
                        return const SizedBox.shrink();
                      }
                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          ConstrainedBox(
                            constraints: const BoxConstraints(maxHeight: 64),
                            child: Image.memory(
                              Uint8List.fromList(bytes),
                              fit: BoxFit.contain,
                            ),
                          ),
                          Text(
                            '${r.value('signer_name') ?? r.value('assignee_name') ?? ''}',
                            style: flowText(Tk.tXs, color: Palette.muted),
                          ),
                        ],
                      );
                    },
                  ),
                ),
            ],
          ),
        ),
    ]);
  }
}
