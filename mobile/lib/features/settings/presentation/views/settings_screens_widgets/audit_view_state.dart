part of '../settings_screens.dart';

class _AuditViewState extends State<_AuditView> {
  final _doc = TextEditingController();
  Strings get t => context.read<LocaleCubit>().state;

  String _name(String prefix, String key) {
    final v = t('$prefix.$key');
    return v == '$prefix.$key' ? key : v;
  }

  /// The audit log is the one place a second matters: two events can share a minute, and the log is
  /// what people read to tell which came first. Everywhere else the clock stops at the minute.
  String _when(String iso) => formatTimestamp(iso, isAr: t.isAr, seconds: true);

  @override
  Widget build(BuildContext context) => BlocSelector<AuditCubit, AuditState, AuditState>(selector: (state) => state, builder: (context, state) => _page(context, state),
  );

  Widget _page(BuildContext context, AuditState state) {
    final cubit = context.read<AuditCubit>();
    final rows = state.rows;
    return Scaffold(
      appBar: _backBar(t, context),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
        children: [
          Text(
            t('audit.title'),
            style: flowText(
              Tk.tDisplay,
              w: FontWeight.w600,
              height: 1.15,
              letter: -0.68,
            ),
          ),
          const SizedBox(height: Tk.s2),
          Text(
            t('audit.subtitle'),
            style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
          ),
          const SizedBox(height: Tk.s4),
          FlowField(
            label: t('audit.docFilter'),
            controller: _doc,
            onSubmitted: (_) => cubit.more(document: _doc.text, reset: true),
          ),
          const SizedBox(height: Tk.s4),
          if (state.failure != null)
            FlowCard(
              child: Text(
                t(state.failure!.messageKey),
                style: flowText(Tk.tSm, color: Palette.muted),
              ),
            ),
          if (!state.loading && state.failure == null && rows.isEmpty)
            FlowEmpty(t('audit.empty')),
          for (final r in rows)
            Padding(
              padding: const EdgeInsets.only(bottom: Tk.s3),
              child: FlowCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '${_name('audit.action', '${r.value('action')}')} · ${_name('audit.entity', '${r.value('entity')}')}',
                      style: flowText(Tk.tSm, w: FontWeight.w600),
                    ),
                    const SizedBox(height: Tk.s1),
                    Text(
                      !r.hasValue('actorName')
                          ? t('audit.system')
                          : '${r.value('actorName')}',
                      style: flowText(Tk.tXs, color: Palette.muted),
                    ),
                    if (r.hasValue('documentNumber'))
                      Text(
                        '${r.value('documentNumber')}',
                        textDirection: TextDirection.ltr,
                        style: flowText(Tk.tXs, color: Palette.muted),
                      ),
                    Text(
                      _when('${r.value('at')}'),
                      textDirection: TextDirection.ltr,
                      style: flowText(Tk.tXs, color: Palette.subtle),
                    ),
                  ],
                ),
              ),
            ),
          if (state.loading) FlowLoadingView(size: 64, inCard: true),
          if (!state.loading && rows.length < state.total)
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: TextButton(
                onPressed: () => cubit.more(document: _doc.text),
                child: Text(t('audit.more')),
              ),
            ),
        ],
      ),
    );
  }
}
