part of '../archive_screens.dart';

extension _ArchiveItemViewParts2Section1 on _ArchiveItemView {
  Widget _archiveItemViewBuildImplPartSection1(
    BuildContext context,
    ArchiveItemCubit cubit,
    dynamic links,
    Strings t,
  ) {
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  t('archive.linkedDocs'),
                  style: flowText(Tk.tMd, w: FontWeight.w600),
                ),
              ),
              if (w.canUpload)
                TextButton(
                  onPressed: () => _link(context),
                  child: Text(t('archive.link')),
                ),
            ],
          ),
          const SizedBox(height: Tk.s2),
          if ((links.isEmpty as bool))
            Text(
              t('archive.noLinks'),
              style: flowText(Tk.tSm, color: Palette.muted),
            ),
          for (final l in (links as List<PayloadDto>))
            Row(
              children: [
                Expanded(
                  child: GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTap: () => w.onOpenDoc('${l.value('documentId')}'),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: Tk.s2),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '${l.value('number') ?? '-'}',
                            textDirection: TextDirection.ltr,
                            style: flowText(Tk.tSm, w: FontWeight.w600),
                          ),
                          Text(
                            '${l.value('summary') ?? ''}',
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: flowText(Tk.tXs, color: Palette.muted),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                if (w.canUpload)
                  IconButton(
                    icon: const Icon(LucideIcons.unlink, size: 18),
                    tooltip: t('archive.unlink'),
                    onPressed: () => cubit.unlink('${l.value('documentId')}'),
                  ),
              ],
            ),
        ],
      ),
    );
  }
}
