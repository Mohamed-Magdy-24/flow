part of '../navision_archive_screen.dart';

extension _NavisionArchiveScreenStateParts2 on _NavisionArchiveScreenState {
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
      body: ListView(
        padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
        children: [
          Text(
            t('archive.tabNavision'),
            style: flowText(
              Tk.tDisplay,
              w: FontWeight.w600,
              height: 1.15,
              letter: -0.68,
            ),
          ),
          const SizedBox(height: Tk.s2),
          Text(
            t('archive.navHint'),
            style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
          ),
          const SizedBox(height: Tk.s4),
          if (_sources.isEmpty && _loaded)
            FlowEmpty(t('archive.navNoSources'))
          else if (_sources.isEmpty)
            FlowLoadingView(size: 64, inCard: true)
          else ...[
            DropdownButton<PayloadDto>(
              isExpanded: true,
              value: _selected,
              hint: Text(t('archive.navSource')),
              items: [
                for (final s in _sources)
                  DropdownMenuItem(
                    value: s,
                    child: Text(
                      '${t.isAr ? s.value('connectionNameAr') : s.value('connectionNameEn')} · ${s.value('name')}${s.hasValue('siteId') ? ' · ${t.isAr ? s.value('siteNameAr') ?? s.value('siteNameEn') ?? '' : s.value('siteNameEn') ?? s.value('siteNameAr') ?? ''}' : ''} (${s.boolean('mine') == true ? t('archive.navMine') : s.value('ownerName') ?? ''})',
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
              ],
              onChanged: (v) {
                _updateState(() => _selected = v);
                _loadPapers();
              },
            ),
            FlowField(
              label: t('searchPlain'),
              controller: _q,
              rtlAware: true,
              onSubmitted: (_) => _loadPapers(),
            ),
            FlowField(
              label: t('archive.navType'),
              controller: _type,
              rtlAware: true,
              onSubmitted: (_) => _loadPapers(),
            ),
            Wrap(
              spacing: Tk.s2,
              children: [
                OutlinedButton(
                  onPressed: () => _pickDate(true),
                  child: Text(
                    '${t('archive.dateFrom')}${_from == null ? '' : ' $_from'}',
                  ),
                ),
                OutlinedButton(
                  onPressed: () => _pickDate(false),
                  child: Text(
                    '${t('archive.dateTo')}${_to == null ? '' : ' $_to'}',
                  ),
                ),
              ],
            ),
            const SizedBox(height: Tk.s4),
            if (_truncated)
              Padding(
                padding: const EdgeInsets.only(bottom: Tk.s3),
                child: Text(
                  t('archive.navTruncated'),
                  style: flowText(Tk.tSm, color: Palette.muted),
                ),
              ),
            if (_loaded && _papers.isEmpty)
              FlowEmpty(t('archive.navEmpty'))
            else
              for (final paper in _papers)
                Padding(
                  padding: const EdgeInsets.only(bottom: Tk.s3),
                  child: FlowCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                '${paper.value('title')}',
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: flowText(Tk.tMd, w: FontWeight.w600),
                              ),
                            ),
                            FlowBadge('${paper.value('type')}', tone: Tone.neutral),
                          ],
                        ),
                        const SizedBox(height: Tk.s1),
                        Text(
                          '${paper.value('key')} · ${paper.value('date') ?? ''}',
                          textDirection: TextDirection.ltr,
                          style: flowText(Tk.tXs, color: Palette.subtle),
                        ),
                      ],
                    ),
                  ),
                ),
          ],
        ],
      ),
    );
  }
}
