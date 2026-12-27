part of '../access_request_screens.dart';

class _AskFormState extends State<_AskForm> {
  final _reason = TextEditingController();
  final Set<String> _roles = {}, _types = {}, _sites = {}, _caps = {};
  Strings get t => context.read<LocaleCubit>().state;

  int get _chosen =>
      _roles.length + _types.length + _sites.length + _caps.length;
  bool get _valid => _reason.text.trim().length >= 3 && _chosen > 0;

  Future<void> _send() async {
    final ok = await context.read<AskAccessCubit>().send(
      reason: _reason.text,
      roles: _roles,
      types: _types,
      sites: _sites,
      capabilities: _caps,
    );
    if (ok && mounted) context.safePop<Object?>(true);
  }

  Widget _pickGroup(
    String label,
    List<(String, String)> items,
    Set<String> picked,
  ) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Padding(
        padding: const EdgeInsets.only(top: Tk.s3, bottom: Tk.s2),
        child: Text(
          label,
          style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
        ),
      ),
      if (items.isEmpty)
        Text('-', style: flowText(Tk.tXs, color: Palette.subtle)),
      Wrap(
        spacing: Tk.s2,
        runSpacing: Tk.s2,
        children: [
          for (final (k, label) in items)
            FilterChip(
              label: Text(label),
              selected: picked.contains(k),
              onSelected: (v) =>
                  setState(() => v ? picked.add(k) : picked.remove(k)),
            ),
        ],
      ),
    ],
  );

  Widget _body(
    List<String> myRoles,
    List<String> myTypes,
    Set<String> mySites,
    AccessOptions o,
  ) {
    return Padding(
      padding: EdgeInsets.fromLTRB(
        Tk.s4,
        Tk.s4,
        Tk.s4,
        MediaQuery.of(context).viewInsets.bottom + Tk.s4,
      ),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              t('req.requestTitle'),
              style: flowText(Tk.tLg, w: FontWeight.w600),
            ),
            const SizedBox(height: Tk.s3),
            FlowField(
              label: t('req.reason'),
              controller: _reason,
              hint: t('req.reasonHint'),
              rtlAware: true,
              onChanged: (_) => setState(() {}),
            ),
            _pickGroup(t('req.roles'), [
              for (final r in o.roles.where((r) => !myRoles.contains(r)))
                (r, t('roles.$r')),
            ], _roles),
            _pickGroup(t('req.types'), [
              for (final x in o.types.where(
                (x) => !myTypes.contains(x.value('code')),
              ))
                ('${x.value('code')}', _typeLabel(t, o, '${x.value('code')}')),
            ], _types),
            _pickGroup(t('req.sites'), [
              for (final s in o.sites.where((s) => !mySites.contains(s.value('id'))))
                (
                  '${s.value('id')}',
                  '${s.value('code')} · ${t.isAr ? s.value('nameAr') : s.value('nameEn')}',
                ),
            ], _sites),
            _pickGroup(t('req.caps'), [
              for (final c in o.capabilities)
                ('${c.value('key')}', t('capabilities.name.${c.value('key')}')),
            ], _caps),
            if (_chosen == 0)
              Padding(
                padding: const EdgeInsets.only(top: Tk.s2),
                child: Text(
                  t('req.nothingChosen'),
                  style: flowText(Tk.tXs, color: Palette.muted),
                ),
              ),
            const SizedBox(height: Tk.s4),
            Wrap(
              alignment: WrapAlignment.spaceBetween,
              spacing: Tk.s2,
              runSpacing: Tk.s2,
              children: [
                TextButton(
                  onPressed: () => context.safePop<Object?>(false),
                  child: Text(t('cancel')),
                ),
                FilledButton(
                  onPressed: _valid && !context.watch<AskAccessCubit>().state
                      ? _send
                      : null,
                  child: Text(t('req.send')),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final myRoles = ((widget.me.value('roles') as List<dynamic>?) ?? const [])
        .cast<String>();
    final myTypes = ((widget.me.value('typeCodes') as List<dynamic>?) ?? const [])
        .cast<String>();
    final mySites = ((widget.me.value('sites') as List<dynamic>?) ?? const [])
        .map((s) => s is Map ? '${s.value('id')}' : '$s')
        .toSet();
    final o = widget.opts;
    return _body(myRoles, myTypes, mySites, o);
  }
}
