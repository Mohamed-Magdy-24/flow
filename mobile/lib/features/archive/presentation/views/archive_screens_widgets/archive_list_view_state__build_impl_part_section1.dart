part of '../archive_screens.dart';

extension _ArchiveListViewStateParts2Section1 on _ArchiveListViewState {
  Widget _archiveListViewStateBuildImplPartSection1(
    BuildContext context,
    dynamic r,
    Strings t,
  ) {
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s3),
      child: FlowCard(
        onTap: () => context.pushNamed(
          FlowRoute.archiveItem.name,
          pathParameters: {'id': '${r.value('id')}'},
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    '${r.value('title')}',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: flowText(Tk.tMd, w: FontWeight.w600),
                  ),
                ),
                FlowBadge('${r.value('typeCode')}', tone: Tone.neutral),
              ],
            ),
            const SizedBox(height: Tk.s1),
            Text(
              '${r.value('docDate')} · ${r.value('siteCode')}${!PayloadDto.fromJson(r).hasValue('referenceNo') ? '' : ' · ${r.value('referenceNo')}'}',
              textDirection: TextDirection.ltr,
              style: flowText(Tk.tXs, color: Palette.subtle),
            ),
            const SizedBox(height: Tk.s1),
            Text(
              '${t('archive.files')}: ${r.value('fileCount')}',
              style: flowText(Tk.tXs, color: Palette.muted),
            ),
          ],
        ),
      ),
    );
  }
}
