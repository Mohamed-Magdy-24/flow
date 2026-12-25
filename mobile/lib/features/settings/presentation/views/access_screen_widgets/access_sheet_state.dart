part of '../access_screen.dart';

class _AccessSheetState extends State<_AccessSheet> {
  late final Set<String> _types = {
    ...(widget.user['typeCodes'] as List? ?? const []).cast<String>(),
  };
  late final Set<String> _sites = {
    ...(widget.user['siteIds'] as List? ?? const []).cast<String>(),
  };
  String? _dept;
  bool _busy = false;
  Strings get t => context.read<LocaleCubit>().state;

  @override
  void initState() {
    super.initState();
    _dept = widget.user['departmentId'] as String?;
  }

  Future<void> _save() async {
    setState(() => _busy = true);
    try {
      await widget.cubit.saveAccess('${widget.user['id']}', {
        'typeCodes': _types.toList(),
        'siteIds': _sites.toList(),
        'departmentId': _dept,
      });
      if (!mounted) return;
      gToast(context, t('access.saved'));
      Navigator.of(context).pop(true);
    } catch (e) {
      if (!mounted) return;
      setState(() => _busy = false);
      gToast(context, failureText(t, e));
    }
  }

  Widget _checks(
    String label,
    List<Map<String, dynamic>> items,
    Set<String> selected,
    String Function(Map<String, dynamic>) idOf,
    String Function(Map<String, dynamic>) nameOf,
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
    final types = ((widget.options['types'] as List?) ?? const [])
        .cast<Map<String, dynamic>>();
    final sites = ((widget.options['sites'] as List?) ?? const [])
        .cast<Map<String, dynamic>>();
    final depts = ((widget.options['departments'] as List?) ?? const [])
        .cast<Map<String, dynamic>>();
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
                  .replaceAll('{name}', '${widget.user['fullName']}'),
              style: flowText(Tk.tLg, w: FontWeight.w600),
            ),
            const SizedBox(height: Tk.s3),
            _checks(
              t('access.types'),
              types,
              _types,
              (m) => '${m['code']}',
              (m) => '${m['code']} · ${t.isAr ? m['nameAr'] : m['nameEn']}',
            ),
            const SizedBox(height: Tk.s3),
            _checks(
              t('access.sites'),
              sites,
              _sites,
              (m) => '${m['id']}',
              (m) => '${m['code']} · ${t.isAr ? m['nameAr'] : m['nameEn']}',
            ),
            const SizedBox(height: Tk.s3),
            DropdownButton<String?>(
              isExpanded: true,
              value: _dept,
              hint: Text(t('settings.department')),
              items: [
                for (final d in depts)
                  DropdownMenuItem(
                    value: '${d['id']}',
                    child: Text(t.isAr ? '${d['nameAr']}' : '${d['nameEn']}'),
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
                  onPressed: () => Navigator.of(context).pop(false),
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
