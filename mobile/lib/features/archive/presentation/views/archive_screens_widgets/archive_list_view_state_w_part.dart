// The State mounted guard lives in the State class (_isMounted); the analyzer cannot see it from this extension part.
// ignore_for_file: use_build_context_synchronously
part of '../archive_screens.dart';

extension _ArchiveListViewStateParts1 on _ArchiveListViewState {
  ArchiveScreen get w => widget.screen;

  void _search() => context.read<ArchiveListCubit>().search(
    ArchiveQuery(
      text: _q.text,
      siteId: _site,
      type: _type.text.trim().isEmpty ? null : _type.text.trim(),
      dateFrom: _dateFrom,
      dateTo: _dateTo,
      mine: _mine,
      hasFiles: _hasFiles,
      sort: _sort,
    ),
  );

  Future<void> _pickDate(bool isFrom) async {
    final picked = await showDatePicker(
      context: context,
      initialDate: DateTime.now(),
      firstDate: DateTime(2000),
      lastDate: DateTime(2100),
    );
    if (picked == null || !_isMounted) return;
    final iso =
        '${picked.year.toString().padLeft(4, '0')}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
    _updateState(() => isFrom ? _dateFrom = iso : _dateTo = iso);
    _search();
  }

  Future<void> _addItem() async {
    final ok = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Palette.surface,
      builder: (_) => _AddSheet(sites: w.sites),
    );
    if (ok == true && _isMounted) context.read<ArchiveListCubit>().refresh();
  }

  Future<void> _bulk() async {
    final ok = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Palette.surface,
      builder: (_) => _BulkSheet(sites: w.sites),
    );
    if (ok != null && _isMounted) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(ok)));
      context.read<ArchiveListCubit>().refresh();
    }
  }

  Future<void> _policy() async {
    final t = context.read<LocaleCubit>().state;
    final cubit = context.read<ArchiveListCubit>();
    final days = await cubit.readPolicy();
    if (days == null || !_isMounted) return;
    final ctl = TextEditingController(text: '$days');
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text(t('archive.ruleTitle')),
        content: SingleChildScrollView(
          child: FlowField(
            label: t('archive.ruleLabel'),
            controller: ctl,
            hint: t('archive.ruleHint'),
            keyboard: TextInputType.number,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(c, false),
            child: Text(t('cancel')),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(c, true),
            child: Text(t('save')),
          ),
        ],
      ),
    );
    if (ok != true) return;
    await cubit.savePolicy(ctl.text);
  }
}
