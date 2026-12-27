part of '../access_request_screens.dart';

class _EditGrantSheetState extends State<_EditGrantSheet> {
  late final Set<String> _roles, _types, _sites, _caps;
  final _note = TextEditingController();
  Strings get t => context.read<LocaleCubit>().state;

  @override
  void initState() {
    super.initState();
    final r = widget.request;
    final u = PayloadDto.fromDynamic(r.value('requester'));
    _roles = {
      ...?(u.value('roleCodes') as List?),
      ...?(r.value('roleCodes') as List?),
    }.cast<String>();
    _types = {
      ...?(u.value('typeCodes') as List?),
      ...?(r.value('typeCodes') as List?),
    }.cast<String>();
    _sites = {
      ...?(u.value('siteIds') as List?),
      ...?(r.value('siteIds') as List?),
    }.cast<String>();
    _caps = {...?(r.value('capabilityKeys') as List?)}.cast<String>();
  }

  Widget _group(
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

  @override
  Widget build(BuildContext context) {
    final o = widget.opts;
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
            Text(t('req.edit'), style: flowText(Tk.tLg, w: FontWeight.w600)),
            if (widget.canRoles)
              _group(t('req.roles'), [
                for (final r in o.roles) (r, t('roles.$r')),
              ], _roles),
            _group(t('req.types'), [
              for (final x in o.types)
                ('${x.value('code')}', _typeLabel(t, o, '${x.value('code')}')),
            ], _types),
            _group(t('req.sites'), [
              for (final s in o.sites)
                (
                  '${s.value('id')}',
                  '${s.value('code')} · ${t.isAr ? s.value('nameAr') : s.value('nameEn')}',
                ),
            ], _sites),
            if (widget.canRoles &&
                widget.request.hasValue('capabilityKeys') &&
                widget.request.list('capabilityKeys').isNotEmpty)
              _group(t('req.caps'), [
                for (final c in widget.request.list('capabilityKeys'))
                  ('$c', t('capabilities.name.$c')),
              ], _caps),
            const SizedBox(height: Tk.s3),
            FlowField(label: t('req.note'), controller: _note, rtlAware: true),
            const SizedBox(height: Tk.s4),
            Wrap(
              alignment: WrapAlignment.spaceBetween,
              spacing: Tk.s2,
              runSpacing: Tk.s2,
              children: [
                TextButton(
                  onPressed: () => context.safePop<Object?>(null),
                  child: Text(t('cancel')),
                ),
                FilledButton(
                  onPressed: () => context.safePop<Object?>({
                    'roleCodes': _roles.toList(),
                    'typeCodes': _types.toList(),
                    'siteIds': _sites.toList(),
                    'capabilityKeys': _caps.toList(),
                    if (_note.text.trim().isNotEmpty) 'note': _note.text.trim(),
                  }),
                  child: Text(t('req.approve')),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
