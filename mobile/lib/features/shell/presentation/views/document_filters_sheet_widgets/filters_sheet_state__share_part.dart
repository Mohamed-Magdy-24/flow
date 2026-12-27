part of '../document_filters_sheet.dart';

extension _FiltersSheetStateParts4 on _FiltersSheetState {
  Future<void> _share(Strings t, ShellState state, PayloadDto saved) async {
    final id = '${saved.value('id')}';
    var kind = 'user';
    var target = '';
    final shares = ((saved.value('shares') as List<dynamic>?) ?? const [])
        .map(PayloadDto.fromDynamic)
        .toList();
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Palette.surface,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, set) => SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(Tk.s4),
            child: SingleChildScrollView(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    t('documents.shareFilterTitle'),
                    style: flowText(Tk.tLg, w: FontWeight.w600),
                  ),
                  const SizedBox(height: Tk.s2),
                  Text(
                    t('documents.shareHint'),
                    style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
                  ),
                  const SizedBox(height: Tk.s4),
                  FlowPicker(
                    label: t('documents.shareFilter'),
                    placeholder: t('documents.shareWithPerson'),
                    value: kind,
                    options: () => {
                      'user': t('documents.shareWithPerson'),
                      'role': t('documents.shareWithRole'),
                      'site': t('documents.shareWithFactory'),
                    },
                    onChanged: (v) => set(() {
                      kind = v;
                      target = '';
                    }),
                  ),
                  const SizedBox(height: Tk.s3),
                  if (kind == 'user')
                    FlowPicker(
                      label: t('documents.shareWithPerson'),
                      placeholder: t('common.choose'),
                      value: target.isEmpty ? null : target,
                      options: () => {
                        for (final u in state.directory)
                          '${u.value('id')}': '${u.value('fullName')}',
                      },
                      onChanged: (v) => set(() => target = v),
                    )
                  else if (kind == 'role')
                    FlowPicker(
                      label: t('documents.shareWithRole'),
                      placeholder: t('common.choose'),
                      value: target.isEmpty ? null : target,
                      options: () => {
                        for (final r in state.roles)
                          r: t('roles.$r') == 'roles.$r' ? r : t('roles.$r'),
                      },
                      onChanged: (v) => set(() => target = v),
                    )
                  else
                    FlowPicker(
                      label: t('documents.shareWithFactory'),
                      placeholder: t('common.choose'),
                      value: target.isEmpty ? null : target,
                      options: () => {
                        for (final s in state.sites)
                          '${s.value('id')}':
                              '${t.isAr ? s.value('nameAr') ?? s.value('nameEn') : s.value('nameEn') ?? s.value('nameAr') ?? s.value('code')}',
                      },
                      onChanged: (v) => set(() => target = v),
                    ),
                  const SizedBox(height: Tk.s4),
                  Row(
                    children: [
                      FilledButton(
                        onPressed: target.isEmpty
                            ? null
                            : () async {
                                await _run(
                                  t,
                                  () => _cubit.shareSavedFilter(id, {
                                    'subjectKind': kind,
                                    if (kind == 'user') 'userId': target,
                                    if (kind == 'role') 'role': target,
                                    if (kind == 'site') 'siteId': target,
                                  }),
                                  'documents.filterShared',
                                );
                                if (ctx.mounted) Navigator.of(ctx).pop();
                              },
                        child: Text(t('documents.shareFilter')),
                      ),
                      const SizedBox(width: Tk.s3),
                      TextButton(
                        onPressed: () => Navigator.of(ctx).pop(),
                        child: Text(t('common.close')),
                      ),
                    ],
                  ),
                  const SizedBox(height: Tk.s4),
                  if (shares.isEmpty)
                    Text(
                      t('documents.noShares'),
                      style: flowText(Tk.tSm, color: Palette.muted),
                    )
                  else
                    for (final share in shares)
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              '${share.value('subjectUserName') ?? share.value('subjectRole') ?? share.value('subjectSiteCode') ?? ''}',
                              style: flowText(Tk.tSm),
                            ),
                          ),
                          TextButton(
                            onPressed: () async {
                              await _run(
                                t,
                                () => _cubit.unshareSavedFilter(
                                  id,
                                  '${share.value('id')}',
                                ),
                                'documents.filterUnshared',
                              );
                              if (ctx.mounted) Navigator.of(ctx).pop();
                            },
                            child: Text(t('common.delete')),
                          ),
                        ],
                      ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
