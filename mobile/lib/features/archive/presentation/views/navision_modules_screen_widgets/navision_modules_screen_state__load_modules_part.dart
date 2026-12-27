// The State mounted guard lives in the State class (_isMounted); the analyzer cannot see it from this extension part.
// ignore_for_file: use_build_context_synchronously
part of '../navision_modules_screen.dart';

extension _NavisionModulesScreenStateParts1 on _NavisionModulesScreenState {
  Future<void> _loadModules() async {
    try {
      final result = await context.read<ArchiveRepository>().navModules();
      if (!_isMounted) return;
      _updateState(() {
        _modules = result.list('items');
        _selected = _modules.isEmpty ? null : _modules.first;
        if (_modules.isEmpty) _loaded = true;
      });
      await _loadRecords();
    } catch (e) {
      if (_isMounted) context.read<NoticeCubit>().fail(e);
    }
  }

  Future<void> _loadRecords({bool silent = false}) async {
    final module = _selected;
    if (module == null) return;
    try {
      final result = await context.read<ArchiveRepository>().navModuleRecords(
        '${module.value('integrationId')}',
        '${module.value('sourceId')}',
        query: _q.text.trim().isEmpty ? null : _q.text.trim(),
      );
      if (!_isMounted) return;
      _updateState(() {
        _records = result.list('items');
        _writable = result.boolean('writable') == true;
        _loaded = true;
      });
    } catch (e) {
      if (!silent && _isMounted) context.read<NoticeCubit>().fail(e);
    }
  }

  Future<void> _write(PayloadDto body) async {
    final module = _selected;
    if (module == null) return;
    try {
      await context.read<ArchiveRepository>().navModuleWrite(
        '${module.value('integrationId')}',
        '${module.value('sourceId')}',
        body,
      );
      await _loadRecords();
    } catch (e) {
      if (_isMounted) context.read<NoticeCubit>().fail(e);
    }
  }
}
