part of '../archive_screens.dart';

class _BulkFormState extends State<_BulkForm> {
  final _type = TextEditingController();
  String? _site;
  DateTime? _date;
  fp.PlatformFile? _file;

  bool get _valid =>
      (_site != null || widget.sites.isEmpty) &&
      _type.text.trim().isNotEmpty &&
      _date != null &&
      _file != null;

  Future<void> _pick() async {
    try {
      final f = await fp.FilePicker.pickFile();
      if (f != null && mounted) setState(() => _file = f);
    } catch (e) { debugPrint('best-effort failed: '); }
  }

  Future<void> _run() async {
    final t = context.read<LocaleCubit>().state;
    final r = await context.read<BulkArchiveCubit>().run(
      siteId: _site ?? '${widget.sites.first.value('id')}',
      typeCode: _type.text,
      date: _date!,
      filename: _file!.name,
      bytes: await _file!.readAsBytes(),
    );
    if (r != null && mounted) {
      context.safePop<Object?>(
        t('archive.importSummary')
            .replaceAll('{created}', '${r.value('created') ?? 0}')
            .replaceAll('{duplicates}', '${r.value('duplicates') ?? 0}')
            .replaceAll('{failed}', '${r.value('failed') ?? 0}'),
      );
    }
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
              t('archive.bulk'),
              style: flowText(Tk.tLg, w: FontWeight.w600),
            ),
            const SizedBox(height: Tk.s2),
            Text(
              t('archive.bulkHint'),
              style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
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
            OutlinedButton(
              onPressed: _pick,
              child: Text(_file == null ? t('archive.bulk') : _file!.name),
            ),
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
                  onPressed: _valid && !busy ? _run : null,
                  child: Text(t('archive.bulk')),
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
    final busy = context.watch<BulkArchiveCubit>().state.busy;
    return _body(t, busy);
  }
}
