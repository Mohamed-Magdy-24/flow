part of '../new_document_screen.dart';

extension _NewDocumentFormStateParts4 on _NewDocumentFormState {
  Widget _page(BuildContext context, NewDocumentState state) {
    context.watch<LocaleCubit>(); // rebuild when the language changes
    final type = _type;
    final needs = (type?['minAttachments'] as num?)?.toInt() ?? 0;
    return Scaffold(
      appBar: FlowTopBar(
        leading: RoundIconButton(
          icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
          tooltip: t('back'),
          onPressed: () => context.safePop<Object?>(),
        ),
      ),
      body: ListView(
        padding: EdgeInsets.fromLTRB(
          Tk.s4,
          Tk.s5,
          Tk.s4,
          Tk.s8 + MediaQuery.viewInsetsOf(context).bottom,
        ),
        children: [
          Padding(
            padding: const EdgeInsets.only(bottom: Tk.s4),
            child: Text(
              t('newTitle'),
              style: flowText(
                Tk.tDisplay,
                w: FontWeight.w600,
                height: 1.15,
                letter: -0.68,
              ),
            ),
          ),
          FlowCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _dropdown<String>(
                  label: t('chooseType'),
                  value: type?['code'] as String?,
                  items: [
                    for (final x in widget.types)
                      DropdownMenuItem(
                        value: x.string('code')!,
                        child: Text(_typeName(x)),
                      ),
                  ],
                  onChanged: (c) {
                    _updateState(() {
                      _type = widget.types.firstWhere((x) => x.value('code') == c);
                      for (final v in _values.values) {
                        v.clear();
                      }
                      _errors.clear();
                    });
                    _scheduleAutosave();
                  },
                ),
                const SizedBox(height: Tk.s4),
                _dropdown<String>(
                  label: t('chooseFactory'),
                  value: _siteId,
                  items: [
                    for (final s in widget.sites)
                      DropdownMenuItem(
                        value: s.string('id')!,
                        child: Text('${t.isAr ? s.value('nameAr') : s.value('nameEn')}'),
                      ),
                  ],
                  onChanged: (v) {
                    _updateState(() => _siteId = v);
                    _scheduleAutosave();
                  },
                ),
                if (type != null) ...[
                  const SizedBox(height: Tk.s4),
                  if (widget.canOnBehalf) ...[
                    _newDocumentFormStatePagePartSection3(context, t),
                    const SizedBox(height: Tk.s4),
                  ],
                  FlowField(
                    key: _keyFor('summary'),
                    label: t('summaryLabel'),
                    controller: _summary,
                    rtlAware: true,
                    errorText: _errorFor('summary', state),
                    onChanged: (_) {
                      if (_errors.remove('summary') != null) {
                        _updateState(() {});
                      }
                    },
                  ),
                  const SizedBox(height: Tk.s4),
                  _newDocumentFormStatePagePartSection1(state, t, type),
                  for (final (index, f) in _fields.indexed) ...[
                    const SizedBox(height: Tk.s4),
                    if (f.value('type') == 'select')
                      _dropdown<String>(
                        label: _fieldLabel(f),
                        value: (_values[f.value('key')]?.text.isEmpty ?? true)
                            ? null
                            : _values[f.value('key')]!.text,
                        items: [
                          for (final o
                              in (f.value('options') as List<dynamic>? ?? const []))
                            DropdownMenuItem(
                              value: '$o',
                              child: Text(
                                t('opt.$o') == 'opt.$o' ? '$o' : t('opt.$o'),
                              ),
                            ),
                        ],
                        onChanged: (v) {
                          _updateState(() {
                            _controllerFor('${f.value('key')}').text = v ?? '';
                            _errors.remove('${f.value('key')}');
                          });
                          _scheduleAutosave();
                        },
                      )
                    else if (f.value('type') == 'date')
                      _DateField(
                        label: _fieldLabel(f),
                        controller: _controllerFor('${f.value('key')}'),
                      )
                    else
                      _newDocumentFormStatePagePartSection2(
                        f,
                        index,
                        state,
                        type,
                      ),
                    if (_errorFor('${f.value('key')}', state) != null &&
                        (f.value('type') == 'select' || f.value('type') == 'date'))
                      Padding(
                        padding: const EdgeInsets.only(top: Tk.s2),
                        child: Text(
                          _errorFor('${f.value('key')}', state)!,
                          style: flowText(Tk.tXs, color: Palette.danger),
                        ),
                      ),
                  ],
                  if (needs > 0)
                    Padding(
                      padding: const EdgeInsets.only(top: Tk.s4),
                      child: Text(
                        t('needsAttach').replaceAll('{count}', '$needs'),
                        style: flowText(
                          Tk.tXs,
                          color: Palette.muted,
                          height: 1.5,
                        ),
                      ),
                    ),
                  if (_autosaved) _newDocumentFormStatePagePartSection4(t),
                  // A refusal that names its fields is already shown under each
                  // one; the sentence at the bottom is for the rest.
                  if (state.errorKey != null && state.fieldErrors.isEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: Tk.s4),
                      child: Text(
                        t(state.errorKey!),
                        style: flowText(Tk.tSm, color: Palette.danger),
                      ),
                    ),
                  const SizedBox(height: Tk.s5),
                  _newDocumentFormStatePagePartSection5(state, t),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
