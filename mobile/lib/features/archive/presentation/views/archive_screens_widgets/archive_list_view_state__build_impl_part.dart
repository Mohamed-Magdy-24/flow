part of '../archive_screens.dart';

extension _ArchiveListViewStateParts2 on _ArchiveListViewState {
  Widget _buildImpl(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: FlowTopBar(
        leading: RoundIconButton(
          icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
          tooltip: t('back'),
          onPressed: () => context.safePop<Object?>(),
        ),
      ),
      body: BlocSelector<ArchiveListCubit, ResourceState<PayloadDto>, ResourceState<PayloadDto>>(selector: (state) => state, builder: (context, state) {
          final items = state is ResourceLoaded<PayloadDto>
              ? state.data.list('items')
              : const <PayloadDto>[];
          return ListView(
            padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
            children: [
              Text(
                t('archive.title'),
                style: flowText(
                  Tk.tDisplay,
                  w: FontWeight.w600,
                  height: 1.15,
                  letter: -0.68,
                ),
              ),
              const SizedBox(height: Tk.s2),
              Text(
                t('archive.subtitle'),
                style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
              ),
              const SizedBox(height: Tk.s4),
              FlowField(
                label: t('searchPlain'),
                controller: _q,
                rtlAware: true,
                hint: t(
                  w.crossSearch
                      ? 'archive.searchPlaceholderCross'
                      : 'archive.searchPlaceholder',
                ),
                onSubmitted: (_) => _search(),
              ),
              // The extra filters stay folded away until asked for, the way the documents list
              // folds its own: spread out, they pushed the records and the actions below the
              // fold on a phone, so the archive opened on a form instead of its papers.
              Padding(
                padding: const EdgeInsets.only(bottom: Tk.s4),
                child: Wrap(
                  spacing: Tk.s2,
                  runSpacing: Tk.s2,
                  children: [
                    OutlinedButton.icon(
                      onPressed: () =>
                          _updateState(() => _filtersOpen = !_filtersOpen),
                      icon: const Icon(LucideIcons.slidersHorizontal, size: 16),
                      label: Text(t('documents.moreFilters')),
                    ),
                    OutlinedButton(
                      onPressed: () => Navigator.of(
                        context,
                      ).push(flowRoute<Object?>((_) => const NavisionArchiveScreen())),
                      child: Text(t('archive.tabNavision')),
                    ),
                  ],
                ),
              ),
              if (_filtersOpen) ...[
                FlowField(
                  label: t('archive.navType'),
                  controller: _type,
                  rtlAware: true,
                  hint: t('archive.typePlaceholder'),
                  onSubmitted: (_) => _search(),
                ),
                _archiveListViewStateBuildImplPartSection2(t),
                DropdownButton<String?>(
                  isExpanded: true,
                  value: _sort,
                  hint: Text(t('archive.sort')),
                  items: [
                    DropdownMenuItem(
                      value: null,
                      child: Text(t('archive.sortDocDate')),
                    ),
                    DropdownMenuItem(
                      value: 'created',
                      child: Text(t('archive.sortCreated')),
                    ),
                    DropdownMenuItem(
                      value: 'title',
                      child: Text(t('archive.sortTitle')),
                    ),
                  ],
                  onChanged: (v) {
                    _updateState(() => _sort = v);
                    _search();
                  },
                ),
              ],
              if (w.sites.length > 1)
                Padding(
                  padding: const EdgeInsets.only(bottom: Tk.s4),
                  child: DropdownButton<String?>(
                    isExpanded: true,
                    value: _site,
                    hint: Text(t('factory')),
                    items: [
                      DropdownMenuItem(
                        value: null,
                        child: Text(t('allFactories')),
                      ),
                      for (final si in w.sites)
                        DropdownMenuItem(
                          value: '${si.value('id')}',
                          child: Text('${si.value('code') ?? si.value('nameEn')}'),
                        ),
                    ],
                    onChanged: (v) {
                      _site = v;
                      _search();
                    },
                  ),
                ),
              const SizedBox(height: Tk.s4),
              if (w.canUpload || w.canManage)
                Padding(
                  padding: const EdgeInsets.only(bottom: Tk.s4),
                  child: Wrap(
                    spacing: Tk.s2,
                    children: [
                      if (w.canUpload)
                        FilledButton(
                          onPressed: _addItem,
                          child: Text(t('archive.add')),
                        ),
                      if (w.canUpload)
                        OutlinedButton(
                          onPressed: _bulk,
                          child: Text(t('archive.bulk')),
                        ),
                      if (w.canManage)
                        OutlinedButton(
                          onPressed: _policy,
                          child: Text(t('archive.ruleButton')),
                        ),
                    ],
                  ),
                ),
              if (state is ResourceLoading<PayloadDto>)
                FlowLoadingView(size: 64, inCard: true)
              else if (state is ResourceFailed<PayloadDto>)
                FlowCard(
                  child: Text(
                    state.failure.sentence(t),
                    style: flowText(Tk.tSm, color: Palette.muted),
                  ),
                )
              else if (items.isEmpty)
                FlowEmpty(
                  _q.text.trim().isEmpty
                      ? t('archive.empty')
                      : t('archive.noResults'),
                )
              else
                for (final r in items)
                  _archiveListViewStateBuildImplPartSection1(context, r, t),
            ],
          );
        },
      ),
    );
  }
}
