part of '../doc_type_editor_screen.dart';

extension _DocTypeEditorFormStateParts5 on _DocTypeEditorFormState {
  Widget _page(BuildContext context, ResourceState<DocTypeEditorData> state) {
    context.watch<LocaleCubit>();
    return Scaffold(
      appBar: FlowTopBar(
        leading: RoundIconButton(
          icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
          tooltip: t('back'),
          onPressed: () => context.safePop<Object?>(),
        ),
      ),
      body: state is! ResourceLoaded<DocTypeEditorData>
          ? Center(
              child: state is! ResourceFailed<DocTypeEditorData>
                  ? const FlowLoading(size: 64)
                  : Text(
                      state.failure.sentence(t),
                      style: flowText(Tk.tSm, color: Palette.muted),
                    ),
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
              children: [
                Text(
                  _creating
                      ? t('docadmin.new')
                      : '${_code.text} · ${t.isAr ? (_nameAr.text.trim().isEmpty ? _nameEn.text : _nameAr.text) : (_nameEn.text.trim().isEmpty ? _nameAr.text : _nameEn.text)}',
                  style: flowText(
                    Tk.tDisplay,
                    w: FontWeight.w600,
                    height: 1.15,
                    letter: -0.68,
                  ),
                ),
                const SizedBox(height: Tk.s4),
                _docTypeEditorFormStatePagePartSection17(t),
                if (!_creating) ...[
                  const SizedBox(height: Tk.s3),
                  _docTypeEditorFormStatePagePartSection11(context, t),
                ],
                const SizedBox(height: Tk.s3),
                FlowCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        t('docadmin.steps'),
                        style: flowText(Tk.tMd, w: FontWeight.w600),
                      ),
                      if (!_creating && _inFlight > 0)
                        _docTypeEditorFormStatePagePartSection18(t),
                      for (var i = 0; i < _steps.length; i++)
                        Padding(
                          padding: const EdgeInsets.only(top: Tk.s3),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              _docTypeEditorFormStatePagePartSection7(t, i),
                              _dropdown(
                                t('docadmin.holder'),
                                _steps[i]['assigneeUserId'] == null
                                    ? 'role'
                                    : 'person',
                                [
                                  ('role', t('docadmin.holderRole')),
                                  ('person', t('docadmin.holderPerson')),
                                ],
                                (v) => _updateState(() {
                                  if (v == 'person') {
                                    _steps[i]['assigneeUserId'] =
                                        _people.isEmpty
                                        ? null
                                        : _people.first.value('id');
                                    _steps[i]['assigneeName'] = _people.isEmpty
                                        ? null
                                        : _people.first.value('fullName');
                                    _steps[i]['roleCode'] = null;
                                  } else {
                                    _steps[i]['assigneeUserId'] = null;
                                    _steps[i]['roleCode'] = 'accounts_manager';
                                  }
                                }),
                              ),
                              if (_steps[i]['assigneeUserId'] != null)
                                _dropdown(
                                  t('docadmin.person'),
                                  '${_steps[i]['assigneeUserId']}',
                                  [
                                    if (!_people.any(
                                      (u) =>
                                          '${u.value('id')}' ==
                                          '${_steps[i]['assigneeUserId']}',
                                    ))
                                      (
                                        '${_steps[i]['assigneeUserId']}',
                                        '${_steps[i]['assigneeName'] ?? _steps[i]['assigneeUserId']}',
                                      ),
                                    for (final u in _people)
                                      ('${u.value('id')}', '${u.value('fullName')}'),
                                  ],
                                  (v) => _updateState(() {
                                    _steps[i]['assigneeUserId'] = v;
                                    _steps[i]['assigneeName'] = _people
                                        .where((u) => '${u.value('id')}' == v)
                                        .map((u) => u.value('fullName'))
                                        .firstOrNull;
                                  }),
                                )
                              else
                                _dropdown(
                                  t('docadmin.role'),
                                  '${_steps[i]['roleCode']}',
                                  [for (final r in _roles) (r, t('roles.$r'))],
                                  (v) => _updateState(
                                    () => _steps[i]['roleCode'] = v,
                                  ),
                                ),
                              _dropdown(
                                t('docadmin.action'),
                                '${_steps[i]['actionKind']}',
                                [
                                  ('approve', t('docadmin.approve')),
                                  (
                                    'receive_and_approve',
                                    t('docadmin.receiveApprove'),
                                  ),
                                ],
                                (v) => _updateState(
                                  () => _steps[i]['actionKind'] = v,
                                ),
                              ),
                              _dropdown(
                                t('docadmin.returnTo'),
                                '${_steps[i]['returnTo'] ?? 'creator'}',
                                [
                                  ('creator', t('docadmin.returnCreator')),
                                  (
                                    'accounts_admin',
                                    t('docadmin.returnAccountsAdmin'),
                                  ),
                                ],
                                (v) => _updateState(
                                  () => _steps[i]['returnTo'] = v,
                                ),
                              ),
                              _docTypeEditorFormStatePagePartSection12(t, i),
                            ],
                          ),
                        ),
                      const SizedBox(height: Tk.s3),
                      _docTypeEditorFormStatePagePartSection3(t),
                    ],
                  ),
                ),

                const SizedBox(height: Tk.s3),
                _docTypeEditorFormStatePagePartSection2(t),
                const SizedBox(height: Tk.s3),
                _docTypeEditorFormStatePagePartSection10(t),
                if (!_creating) ...[
                  const SizedBox(height: Tk.s3),
                  _docTypeEditorFormStatePagePartSection6(t),
                ],
                const SizedBox(height: Tk.s4),
                FilledButton(
                  onPressed: _valid && !_saving ? _save : null,
                  child: Text(
                    t(_creating ? 'docadmin.create' : 'docadmin.save'),
                  ),
                ),
              ],
            ),
    );
  }
}
