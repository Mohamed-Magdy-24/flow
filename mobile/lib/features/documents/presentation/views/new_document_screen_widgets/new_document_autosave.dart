import 'dart:async';

import 'package:flow_mobile/features/documents/data/draft_autosave_store.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_form_dto.dart';
import 'package:flow_mobile/features/documents/domain/entities/field_values.dart';

/// Keeps the non-sensitive part of the form on the device as it is
/// typed, debounced so a keystroke is not a keystore write. Figures
/// and the on-behalf person are never written (see
/// [autosavableValues]).
class NewDocumentAutosave {
  NewDocumentAutosave({
    required this._store,
    required this._ownerId,
    required this._currentDraft,
    required this._isMounted,
    required this._onAutosavedChanged,
  });

  final DraftAutosaveStore _store;
  final String? _ownerId;
  final LocalDraft Function() _currentDraft;
  final bool Function() _isMounted;
  final void Function(bool autosaved) _onAutosavedChanged;
  Timer? _timer;
  bool _autosaved = false;

  bool get autosaved => _autosaved;

  void markRestored() => _autosaved = true;

  void schedule() {
    _timer?.cancel();
    _timer = Timer(const Duration(milliseconds: 600), () async {
      final draft = _currentDraft();
      if (draft.isEmpty) {
        await _store.clear(_ownerId);
        if (_isMounted() && _autosaved) {
          _autosaved = false;
          _onAutosavedChanged(false);
        }
        return;
      }
      await _store.write(_ownerId, draft);
      if (_isMounted() && !_autosaved) {
        _autosaved = true;
        _onAutosavedChanged(true);
      }
    });
  }

  /// The paper exists now; the on-device copy has done its job.
  Future<void> clear() async {
    _timer?.cancel();
    await _store.clear(_ownerId);
  }

  void dispose() => _timer?.cancel();
}

/// The non-sensitive values of [fields] worth keeping from [typed].
FieldValues newDocumentAutosavableValues(
  List<NewDocumentFieldDto> fields,
  FieldValues typed,
) => autosavableValues(fields, typed);
