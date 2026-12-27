part of '../navision_modules_screen.dart';

extension _NavisionModulesScreenStateParts3 on _NavisionModulesScreenState {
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
          if (_modules.isEmpty && _loaded)
            FlowEmpty(t('archive.navNoSources'))
          else if (_modules.isEmpty)
            FlowLoadingView(size: 64, inCard: true)
          else ...[
            DropdownButton<PayloadDto>(
              isExpanded: true,
              value: _selected,
              items: [
                for (final m in _modules)
                  DropdownMenuItem(
                    value: m,
                    child: Text(
                      '${m.value('name')} · ${m.value('entitySet')}',
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
              ],
              onChanged: (v) {
                _updateState(() => _selected = v);
                _loadRecords();
              },
            ),
            FlowField(
              label: t('searchPlain'),
              controller: _q,
              rtlAware: true,
              onSubmitted: (_) => _loadRecords(),
            ),
            if (_writable)
              OutlinedButton(
                onPressed: () => _edit(
                  '',
                  _records.isEmpty
                      ? const PayloadDto.empty()
                      : PayloadDto.from(
                          (_records.first.value('fields') as Map).map(
                            (k, v) => MapEntry('$k', ''),
                          ),
                        ),
                ),
                child: Text(t('archiveAdd')),
              ),
            const SizedBox(height: Tk.s3),
            for (final r in _records)
              FlowCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      Strings.ltr('${r.value('key')}'),
                      style: flowText(Tk.tSm, w: FontWeight.w600),
                    ),
                    for (final e in (r.value('fields') as Map).entries.take(6))
                      Text(
                        '${e.key}: ${e.value}',
                        style: flowText(Tk.tSm, color: Palette.muted),
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                      ),
                    if (_writable)
                      Row(
                        children: [
                          TextButton(
                            onPressed: () => _edit(
                              '${r.value('key')}',
                              PayloadDto.fromDynamic(r.value('fields') as Map),
                            ),
                            child: Text(t('commonEdit')),
                          ),
                          TextButton(
                            onPressed: () => _write(
                              PayloadDto({
                                'action': 'delete',
                                'key': '${r.value('key')}',
                              }),
                            ),
                            child: Text(t('delete')),
                          ),
                        ],
                      ),
                  ],
                ),
              ),
          ],
        ],
      ),
    );
  }
}
