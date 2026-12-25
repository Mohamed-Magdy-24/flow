part of '../archive_screens.dart';

extension _ArchiveItemViewParts2 on _ArchiveItemView {
  Widget _buildImpl(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    final cubit = context.read<ArchiveItemCubit>();
    return Scaffold(
      appBar: FlowTopBar(
        leading: RoundIconButton(
          icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
          tooltip: t('back'),
          onPressed: () => Navigator.of(context).pop(),
        ),
        actions: [
          if (w.canDelete)
            RoundIconButton(
              icon: LucideIcons.trash2,
              tooltip: t('delete'),
              onPressed: () => _delete(context),
            ),
        ],
      ),
      body: BlocBuilder<ArchiveItemCubit, ResourceState<JsonMap>>(
        builder: (context, state) {
          if (state is ResourceLoading<JsonMap>) {
            return const Padding(
              padding: EdgeInsets.all(Tk.s4),
              child: FlowCard(child: Center(child: FlowLoading(size: 64))),
            );
          }
          if (state is ResourceFailed<JsonMap>) {
            return Center(
              child: Text(
                state.failure.sentence(t),
                style: flowText(Tk.tSm, color: Palette.muted),
              ),
            );
          }
          final data = (state as ResourceLoaded<JsonMap>).data;
          final item = data['item'] as JsonMap;
          final files = data.list('files');
          final links = data.list('links');
          Widget row(String k, String v) => Padding(
            padding: const EdgeInsets.only(bottom: Tk.s2),
            child: LayoutBuilder(
              builder: (context, box) => Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SizedBox(
                    width: (box.maxWidth * 0.38).clamp(72.0, 150.0),
                    child: Text(
                      k,
                      style: flowText(Tk.tXs, color: Palette.muted),
                    ),
                  ),
                  const SizedBox(width: Tk.s2),
                  Expanded(child: Text(v, style: flowText(Tk.tSm))),
                ],
              ),
            ),
          );
          return ListView(
            padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
            children: [
              Text(
                '${item['title']}',
                style: flowText(Tk.tXl, w: FontWeight.w600, height: 1.2),
              ),
              const SizedBox(height: Tk.s4),
              FlowCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    row(t('type'), '${item['typeCode']}'),
                    row(t('archive.date'), '${item['docDate']}'),
                    row(t('factory'), '${item['siteCode']}'),
                    if (item['referenceNo'] != null)
                      row(t('archive.reference'), '${item['referenceNo']}'),
                    if (item['notes'] != null)
                      row(t('archive.notes'), '${item['notes']}'),
                  ],
                ),
              ),
              const SizedBox(height: Tk.s3),
              FlowCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            t('archive.files'),
                            style: flowText(Tk.tMd, w: FontWeight.w600),
                          ),
                        ),
                        if (w.canUpload)
                          TextButton(
                            onPressed: () => _upload(context),
                            child: Text(t('archive.uploadMore')),
                          ),
                      ],
                    ),
                    const SizedBox(height: Tk.s2),
                    if (files.isEmpty)
                      Text('-', style: flowText(Tk.tSm, color: Palette.muted)),
                    for (final f in files)
                      Padding(
                        padding: const EdgeInsets.only(bottom: Tk.s2),
                        child: Row(
                          children: [
                            Icon(
                              LucideIcons.paperclip,
                              size: 16,
                              color: Palette.muted,
                            ),
                            const SizedBox(width: Tk.s2),
                            Expanded(
                              child: Text(
                                '${f['fileName']}',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                textDirection: TextDirection.ltr,
                                style: flowText(Tk.tSm),
                              ),
                            ),
                            if (f['byteSize'] case final num bytes)
                              Text(
                                fileSize(bytes.toInt()),
                                textDirection: TextDirection.ltr,
                                style: flowText(Tk.tXs, color: Palette.muted),
                              ),
                            IconButton(
                              icon: const Icon(LucideIcons.download, size: 18),
                              tooltip: t('download'),
                              onPressed: () => _download(context, f),
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: Tk.s3),
              _archiveItemViewBuildImplPartSection1(context, cubit, links, t),
            ],
          );
        },
      ),
    );
  }
}
