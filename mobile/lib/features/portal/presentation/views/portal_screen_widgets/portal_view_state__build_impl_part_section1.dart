part of '../portal_screen.dart';

extension _PortalViewStateParts2Section1 on _PortalViewState {
  Widget _portalViewStateBuildImplPartSection1(dynamic paper, Strings t) {
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s3),
      child: FlowCard(
        onTap: () => _openPdf((paper as PayloadDto)),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    '${paper.value('internalId') ?? paper.value('uuid')}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: flowText(Tk.tMd, w: FontWeight.w600),
                  ),
                ),
                FlowBadge('${paper.value('type') ?? ''}', tone: Tone.neutral),
              ],
            ),
            const SizedBox(height: Tk.s1),
            Text(
              '${paper.value('issueDate') ?? ''} · ${paper.value('receiverName') ?? ''} · ${paper.value('status') ?? ''}',
              style: flowText(Tk.tXs, color: Palette.subtle),
            ),
            const SizedBox(height: Tk.s1),
            Text(
              '${paper.value('totalAmount') ?? ''} ${paper.value('currency') ?? ''} · ${t('portal.download')}',
              style: flowText(Tk.tXs, color: Palette.muted),
            ),
            const SizedBox(height: Tk.s2),
            Text(
              t('portal.controlHint'),
              style: flowText(Tk.tXs, color: Palette.subtle),
            ),
            const SizedBox(height: Tk.s2),
            Wrap(
              spacing: Tk.s2,
              children: [
                FilledButton(
                  onPressed: () => _act((paper as PayloadDto), 'accept'),
                  child: Text(t('portal.accept')),
                ),
                OutlinedButton(
                  onPressed: () => _act((paper as PayloadDto), 'reject'),
                  child: Text(t('portal.reject')),
                ),
                OutlinedButton(
                  onPressed: () => _act((paper as PayloadDto), 'cancel'),
                  child: Text(t('portal.cancelPaper')),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
