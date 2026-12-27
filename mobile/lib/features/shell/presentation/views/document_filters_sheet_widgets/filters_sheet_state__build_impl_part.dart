part of '../document_filters_sheet.dart';

extension _FiltersSheetStateParts2 on _FiltersSheetState {
  Widget _buildImpl(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return BlocSelector<ShellCubit, ShellState, ShellState>(selector: (state) => state, builder: (context, state) {
        final people = {
          '': t('documents.anyPerson'),
          for (final u in state.directory) '${u.value('id')}': '${u.value('fullName')}',
        };
        return SafeArea(
          child: Padding(
            padding: EdgeInsets.only(
              left: Tk.s4,
              right: Tk.s4,
              top: Tk.s4,
              bottom: MediaQuery.of(context).viewInsets.bottom + Tk.s4,
            ),
            child: SingleChildScrollView(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    t('documents.moreFilters'),
                    style: flowText(Tk.tLg, w: FontWeight.w600),
                  ),
                  const SizedBox(height: Tk.s4),
                  Row(
                    children: [
                      Expanded(
                        child: FlowField(
                          label: t('documents.createdFrom'),
                          controller: _ctls.value('createdFrom')!,
                          hint: '2026-12-01',
                        ),
                      ),
                      const SizedBox(width: Tk.s3),
                      Expanded(
                        child: FlowField(
                          label: t('documents.createdTo'),
                          controller: _ctls.value('createdTo')!,
                          hint: '2026-12-31',
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: Tk.s3),
                  Row(
                    children: [
                      Expanded(
                        child: FlowField(
                          label: t('documents.amountMin'),
                          controller: _ctls.value('amountMin')!,
                          keyboard: const TextInputType.numberWithOptions(
                            decimal: true,
                          ),
                        ),
                      ),
                      const SizedBox(width: Tk.s3),
                      Expanded(
                        child: FlowField(
                          label: t('documents.amountMax'),
                          controller: _ctls.value('amountMax')!,
                          keyboard: const TextInputType.numberWithOptions(
                            decimal: true,
                          ),
                        ),
                      ),
                      const SizedBox(width: Tk.s3),
                      Expanded(
                        child: FlowField(
                          label: t('documents.currency'),
                          controller: _ctls.value('currency')!,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: Tk.s3),
                  FlowPicker(
                    label: t('documents.creator'),
                    placeholder: t('documents.anyPerson'),
                    value: _creatorId.isEmpty ? null : _creatorId,
                    options: () => people,
                    onChanged: (v) => _updateState(() => _creatorId = v),
                  ),
                  const SizedBox(height: Tk.s3),
                  FlowPicker(
                    label: t('documents.handler'),
                    placeholder: t('documents.anyPerson'),
                    value: _handlerId.isEmpty ? null : _handlerId,
                    options: () => people,
                    onChanged: (v) => _updateState(() => _handlerId = v),
                  ),
                  const SizedBox(height: Tk.s3),
                  FlowPicker(
                    label: t('documents.factory'),
                    placeholder: t('documents.allFactories'),
                    value: _siteId.isEmpty ? null : _siteId,
                    options: () => {
                      '': t('documents.allFactories'),
                      for (final s in state.sites)
                        '${s.value('id')}':
                            '${t.isAr ? s.value('nameAr') ?? s.value('nameEn') : s.value('nameEn') ?? s.value('nameAr') ?? s.value('code')}',
                    },
                    onChanged: (v) => _updateState(() => _siteId = v),
                  ),
                  const SizedBox(height: Tk.s4),
                  Row(
                    children: [
                      FilledButton(
                        onPressed: () async {
                          await _cubit.applyFilters(_values());
                          if (context.mounted) context.safePop<Object?>();
                        },
                        child: Text(t('documents.apply')),
                      ),
                      const SizedBox(width: Tk.s3),
                      TextButton(
                        onPressed: () async {
                          await _cubit.clearFilters();
                          if (context.mounted) context.safePop<Object?>();
                        },
                        child: Text(t('documents.clearFilters')),
                      ),
                      const Spacer(),
                      TextButton(
                        onPressed: () => _saveCurrent(t),
                        child: Text(t('documents.saveFilter')),
                      ),
                    ],
                  ),
                  const SizedBox(height: Tk.s5),
                  Text(
                    t('documents.savedFilters'),
                    style: flowText(Tk.tMd, w: FontWeight.w600),
                  ),
                  const SizedBox(height: Tk.s2),
                  if (state.savedFilters.isEmpty)
                    Text(
                      t('documents.savedFiltersPlaceholder'),
                      style: flowText(Tk.tSm, color: Palette.muted),
                    ),
                  for (final saved in state.savedFilters)
                    _savedRow(t, state, saved),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}
