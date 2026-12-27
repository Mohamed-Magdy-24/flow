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
          onPressed: () => context.safePop<Object?>(),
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
      body: BlocSelector<ArchiveItemCubit, ResourceState<PayloadDto>, ResourceState<PayloadDto>>(selector: (state) => state, builder: (context, state) {
          if (state is ResourceLoading<PayloadDto>) {
            return const Padding(
              padding: EdgeInsets.all(Tk.s4),
              child: FlowLoadingView(size: 64, inCard: true),
            );
          }
          if (state is ResourceFailed<PayloadDto>) {
            return FlowErrorView(message: state.failure.sentence(t));
          }
          final data = (state as ResourceLoaded<PayloadDto>).data;
          final item = PayloadDto.fromDynamic(data.value('item'));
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
                '${item.value('title')}',
                style: flowText(Tk.tXl, w: FontWeight.w600, height: 1.2),
              ),
              const SizedBox(height: Tk.s4),
              FlowCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    row(t('type'), '${item.value('typeCode')}'),
                    row(t('archive.date'), '${item.value('docDate')}'),
                    row(t('factory'), '${item.value('siteCode')}'),
                    if (item.hasValue('referenceNo'))
                      row(t('archive.reference'), '${item.value('referenceNo')}'),
                    if (item.hasValue('notes'))
                      row(t('archive.notes'), '${item.value('notes')}'),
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
                                '${f.value('fileName')}',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                textDirection: TextDirection.ltr,
                                style: flowText(Tk.tSm),
                              ),
                            ),
                            if (f.value('byteSize') case final num bytes)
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
