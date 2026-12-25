part of '../document_filters_sheet.dart';

extension _FiltersSheetStateParts1 on _FiltersSheetState {
  ShellCubit get _cubit => context.read<ShellCubit>();

  Future<void> _run(
    Strings t,
    Future<void> Function() job, [
    String? doneKey,
  ]) async {
    try {
      await job();
      if (_isMounted && doneKey != null) gToast(context, t(doneKey));
    } catch (e) {
      if (_isMounted) gToast(context, Failure.from(e).sentence(t));
    }
  }

  Map<String, String> _values() => {
    for (final e in _ctls.entries)
      e.key: e.key == 'currency'
          ? e.value.text.trim().toUpperCase()
          : e.value.text.trim(),
    'creatorId': _creatorId,
    'handlerId': _handlerId,
    'siteId': _siteId,
  };
}
