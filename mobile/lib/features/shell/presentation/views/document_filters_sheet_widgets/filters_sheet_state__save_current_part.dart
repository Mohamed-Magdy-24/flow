// The State mounted guard lives in the State class (_isMounted); the analyzer cannot see it from this extension part.
// ignore_for_file: use_build_context_synchronously
part of '../document_filters_sheet.dart';

extension _FiltersSheetStateParts3 on _FiltersSheetState {
  Future<void> _saveCurrent(Strings t) async {
    final r = await askFields(
      context,
      t,
      icon: LucideIcons.bookmark,
      title: t('documents.saveFilterTitle'),
      labels: [t('documents.filterName')],
    );
    if (r == null || !_isMounted) return;
    await _cubit.applyFilters(_values());
    await _run(
      t,
      () => _cubit.saveCurrentFilter(r.first),
      'documents.filterSaved',
    );
  }

  Widget _savedRow(Strings t, ShellState state, PayloadDto saved) {
    final mine = saved.boolean('mine') == true;
    final id = '${saved.value('id')}';
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s2),
      child: FlowCard(
        padding: const EdgeInsets.all(Tk.s3),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    mine
                        ? '${saved.value('name')}'
                        : '${saved.value('name')} · ${t('documents.sharedBy').replaceAll('{name}', '${saved.value('ownerName')}')}',
                    style: flowText(Tk.tSm, w: FontWeight.w600),
                  ),
                ),
                TextButton(
                  onPressed: () async {
                    await _cubit.applySavedFilter(saved);
                    if (_isMounted) context.safePop<Object?>();
                  },
                  child: Text(t('documents.apply')),
                ),
              ],
            ),
            if (mine)
              Wrap(
                spacing: Tk.s2,
                children: [
                  TextButton(
                    onPressed: () => _rename(t, id),
                    child: Text(t('documents.renameFilter')),
                  ),
                  TextButton(
                    onPressed: () => _run(
                      t,
                      () => _cubit.updateSavedFilterToCurrent(id),
                      'documents.filterUpdated',
                    ),
                    child: Text(t('documents.editFilter')),
                  ),
                  TextButton(
                    onPressed: () => _share(t, state, saved),
                    child: Text(t('documents.shareFilter')),
                  ),
                  TextButton(
                    onPressed: () => _run(
                      t,
                      () => _cubit.deleteSavedFilter(id),
                      'documents.filterDeleted',
                    ),
                    child: Text(t('common.delete')),
                  ),
                ],
              ),
          ],
        ),
      ),
    );
  }

  Future<void> _rename(Strings t, String id) async {
    final r = await askFields(
      context,
      t,
      icon: LucideIcons.pencil,
      title: t('documents.renameFilter'),
      labels: [t('documents.filterName')],
    );
    if (r == null || !_isMounted) return;
    await _run(
      t,
      () => _cubit.renameSavedFilter(id, r.first),
      'documents.filterUpdated',
    );
  }
}
