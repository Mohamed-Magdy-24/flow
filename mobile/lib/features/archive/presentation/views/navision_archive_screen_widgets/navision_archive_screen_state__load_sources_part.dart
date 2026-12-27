// The State mounted guard lives in the State class (_isMounted); the analyzer cannot see it from this extension part.
// ignore_for_file: use_build_context_synchronously
part of '../navision_archive_screen.dart';

extension _NavisionArchiveScreenStateParts1 on _NavisionArchiveScreenState {
  Future<void> _loadSources() async {
    try {
      final result = await context.read<ArchiveRepository>().navSources();
      if (!_isMounted) return;
      _updateState(() {
        _sources = result.list('items');
        _selected = _sources.isEmpty ? null : _sources.first;
        if (_sources.isEmpty) _loaded = true;
      });
      await _loadPapers();
    } catch (e) {
      if (_isMounted) context.read<NoticeCubit>().fail(e);
    }
  }

  Future<void> _loadPapers() async {
    final source = _selected;
    if (source == null) return;
    try {
      final result = await context.read<ArchiveRepository>().navPapers(
        '${source.value('integrationId')}',
        '${source.value('sourceId')}',
        query: _q.text.trim().isEmpty ? null : _q.text.trim(),
        type: _type.text.trim().isEmpty ? null : _type.text.trim(),
        from: _from,
        to: _to,
      );
      if (!_isMounted) return;
      _updateState(() {
        _papers = result.list('items');
        _truncated = result.boolean('truncated') == true;
        _loaded = true;
      });
    } catch (e) {
      if (_isMounted) context.read<NoticeCubit>().fail(e);
    }
  }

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
    _updateState(() => isFrom ? _from = iso : _to = iso);
    await _loadPapers();
  }
}
