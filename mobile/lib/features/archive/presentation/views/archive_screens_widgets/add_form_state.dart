part of '../archive_screens.dart';

class _AddFormState extends State<_AddForm> {
  final _type = TextEditingController(),
      _title = TextEditingController(),
      _ref = TextEditingController(),
      _notes = TextEditingController();
  String? _site;
  DateTime? _date;

  bool get _valid =>
      (_site != null || widget.sites.isEmpty) &&
      _type.text.trim().isNotEmpty &&
      _title.text.trim().isNotEmpty &&
      _date != null;

  Future<void> _save() async {
    final ok = await context.read<AddArchiveCubit>().save(
      siteId: _site ?? '${widget.sites.first.value('id')}',
      typeCode: _type.text,
      title: _title.text,
      reference: _ref.text,
      date: _date!,
      notes: _notes.text,
    );
    if (ok && mounted) context.safePop<Object?>(true);
  }

  Widget _body(Strings t, bool busy) {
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
              t('archive.addTitle'),
              style: flowText(Tk.tLg, w: FontWeight.w600),
            ),
            const SizedBox(height: Tk.s3),
            if (widget.sites.isNotEmpty) ...[
              DropdownButton<String>(
                isExpanded: true,
                value: _site,
                hint: Text(t('factory')),
                items: [
                  for (final si in widget.sites)
                    DropdownMenuItem(
                      value: '${si.value('id')}',
                      child: Text('${si.value('code') ?? si.value('nameEn')}'),
                    ),
                ],
                onChanged: (v) => setState(() => _site = v),
              ),
              const SizedBox(height: Tk.s3),
            ],
            FlowField(
              label: t('type'),
              controller: _type,
              onChanged: (_) => setState(() {}),
            ),
            const SizedBox(height: Tk.s3),
            FlowField(
              label: t('archive.fieldTitle'),
              controller: _title,
              rtlAware: true,
              onChanged: (_) => setState(() {}),
            ),
            const SizedBox(height: Tk.s3),
            FlowField(
              label: t('archive.reference'),
              controller: _ref,
              onChanged: (_) => setState(() {}),
            ),
            const SizedBox(height: Tk.s3),
            OutlinedButton(
              onPressed: () async {
                final d = await _pickDay(context);
                if (d != null) setState(() => _date = d);
              },
              child: Text(
                '${t('archive.docDate')}: ${_date == null ? '-' : formatDate(_date!, isAr: t.isAr)}',
              ),
            ),
            const SizedBox(height: Tk.s3),
            FlowField(
              label: t('archive.notes'),
              controller: _notes,
              rtlAware: true,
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
                  onPressed: _valid && !busy ? _save : null,
                  child: Text(t('archive.add')),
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
    final t = context.watch<LocaleCubit>().state;
    final busy = context.watch<AddArchiveCubit>().state.busy;
    return _body(t, busy);
  }
}
