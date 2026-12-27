part of '../access_screen.dart';

class _AccessSheetState extends State<_AccessSheet> {
  late final Set<String> _types = {
    ...(widget.user.value('typeCodes') as List? ?? const []).cast<String>(),
  };
  late final Set<String> _sites = {
    ...(widget.user.value('siteIds') as List? ?? const []).cast<String>(),
  };
  String? _dept;
  bool _busy = false;
  Strings get t => context.read<LocaleCubit>().state;

  @override
  void initState() {
    super.initState();
    _dept = widget.user.string('departmentId');
  }

  Future<void> _save() async {
    setState(() => _busy = true);
    try {
      await widget.cubit.saveAccess(
        '${widget.user.value('id')}',
        PayloadDto({
          'typeCodes': _types.toList(),
          'siteIds': _sites.toList(),
          'departmentId': _dept,
        }),
      );
      if (!mounted) return;
      gToast(context, t('access.saved'));
      context.safePop<Object?>(true);
    } catch (e) {
      if (!mounted) return;
      setState(() => _busy = false);
      gToast(context, failureText(t, e));
    }
  }

  Widget _checks(
    String label,
    List<PayloadDto> items,
    Set<String> selected,
    String Function(PayloadDto) idOf,
    String Function(PayloadDto) nameOf,
  ) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        label,
        style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
      ),
      for (final it in items)
        CheckboxListTile(
          dense: true,
          contentPadding: EdgeInsets.zero,
          title: Text(nameOf(it), style: flowText(Tk.tSm)),
          value: selected.contains(idOf(it)),
          onChanged: (v) => setState(
            () =>
                v == true ? selected.add(idOf(it)) : selected.remove(idOf(it)),
          ),
        ),
    ],
  );

  @override
  Widget build(BuildContext context) {
    final types = widget.options.list('types');
    final sites = widget.options.list('sites');
    final depts = widget.options.list('departments');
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
              t('access.editFor')
                  .replaceAll('{name}', '${widget.user.value('fullName')}'),
              style: flowText(Tk.tLg, w: FontWeight.w600),
            ),
            const SizedBox(height: Tk.s3),
            _checks(
              t('access.types'),
              types,
              _types,
              (m) => '${m.value('code')}',
              (m) => '${m.value('code')} · ${t.isAr ? m.value('nameAr') : m.value('nameEn')}',
            ),
            const SizedBox(height: Tk.s3),
            _checks(
              t('access.sites'),
              sites,
              _sites,
              (m) => '${m.value('id')}',
              (m) => '${m.value('code')} · ${t.isAr ? m.value('nameAr') : m.value('nameEn')}',
            ),
            const SizedBox(height: Tk.s3),
            DropdownButton<String?>(
              isExpanded: true,
              value: _dept,
              hint: Text(t('settings.department')),
              items: [
                for (final d in depts)
                  DropdownMenuItem(
                    value: '${d.value('id')}',
                    child: Text(t.isAr ? '${d.value('nameAr')}' : '${d.value('nameEn')}'),
                  ),
              ],
              onChanged: (v) => setState(() => _dept = v),
            ),
            Text(
              t('access.departmentHint'),
              style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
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
                  onPressed: _busy ? null : _save,
                  child: Text(t('save')),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
