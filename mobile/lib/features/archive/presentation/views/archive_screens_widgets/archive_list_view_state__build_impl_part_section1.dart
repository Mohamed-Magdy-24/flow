part of '../archive_screens.dart';

extension _ArchiveListViewStateParts2Section1 on _ArchiveListViewState {
  Widget _archiveListViewStateBuildImplPartSection1(
    BuildContext context,
    dynamic r,
    dynamic t,
  ) {
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s3),
      child: FlowCard(
        onTap: () => Navigator.of(context).push(
          flowRoute(
            (_) => ArchiveItemScreen(
              id: '${r['id']}',
              onOpenDoc: w.onOpenDoc,
              canUpload: w.canUpload,
              canDelete: w.canDelete,
            ),
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    '${r['title']}',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: flowText(Tk.tMd, w: FontWeight.w600),
                  ),
                ),
                FlowBadge('${r['typeCode']}', tone: Tone.neutral),
              ],
            ),
            const SizedBox(height: Tk.s1),
            Text(
              '${r['docDate']} · ${r['siteCode']}${r['referenceNo'] == null ? '' : ' · ${r['referenceNo']}'}',
              textDirection: TextDirection.ltr,
              style: flowText(Tk.tXs, color: Palette.subtle),
            ),
            const SizedBox(height: Tk.s1),
            Text(
              '${t('archive.files')}: ${r['fileCount']}',
              style: flowText(Tk.tXs, color: Palette.muted),
            ),
          ],
        ),
      ),
    );
  }
}
