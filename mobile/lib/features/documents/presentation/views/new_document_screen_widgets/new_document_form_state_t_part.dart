part of '../new_document_screen.dart';

extension _NewDocumentFormStateParts1 on _NewDocumentFormState {
  Strings get t => context.read<LocaleCubit>().state;

  TextEditingController _controllerFor(String key) => _values.putIfAbsent(
    key,
    () => TextEditingController()..addListener(_scheduleAutosave),
  );

  GlobalKey _keyFor(String key) => _fieldKeys.putIfAbsent(key, GlobalKey.new);

  /// Puts back the non-sensitive part of a form this account left unfinished.
  Future<void> _restore() async {
    final draft = await widget.autosaveStore.read(widget.ownerId);
    if (draft == null || draft.isEmpty || !_isMounted) return;
    // Typing that started before the restore landed wins over the copy.
    if (_summary.text.trim().isNotEmpty ||
        _values.values.any((c) => c.text.trim().isNotEmpty)) {
      return;
    }
    _updateState(() {
      final type = widget.types
          .where((x) => x.value('code') == draft.typeCode)
          .firstOrNull;
      if (type != null) _type = type;
      if (widget.sites.any((s) => s.value('id') == draft.siteId)) {
        _siteId = draft.siteId;
      }
      _summary.text = draft.summary;
      if (draft.currency.trim().isNotEmpty) _currency.text = draft.currency;
      for (final e in draft.values.entries) {
        _controllerFor(e.key).text = e.value;
      }
      _autosaved = true;
    });
  }

  /// Keeps the non-sensitive part of the form on the device as it is typed,
  /// debounced so a keystroke is not a keystore write. Figures and the
  /// on-behalf person are never written (see [autosavableValues]).
  void _scheduleAutosave() {
    _autosaveTimer?.cancel();
    _autosaveTimer = Timer(const Duration(milliseconds: 600), () async {
      final draft = LocalDraft(
        typeCode: _type?['code'] as String?,
        siteId: _siteId,
        summary: _summary.text,
        currency: _currency.text.trim().toUpperCase(),
        values: autosavableValues(_fields, {
          for (final e in _values.entries) e.key: e.value.text,
        }),
        savedAt: DateTime.now(),
      );
      if (draft.isEmpty) {
        await widget.autosaveStore.clear(widget.ownerId);
        if (_isMounted && _autosaved) _updateState(() => _autosaved = false);
        return;
      }
      await widget.autosaveStore.write(widget.ownerId, draft);
      if (_isMounted && !_autosaved) _updateState(() => _autosaved = true);
    });
  }

  List<PayloadDto> get _fields =>
      (PayloadDto.fromDynamic(_type?['formSchema'])['fields']
                  as List<dynamic>? ??
              const [])
          .cast<PayloadDto>();

  /// A field's label is the type's own text for this language when the type carries it, and
  /// otherwise the catalogue entry its key names. The demo types ship a key and no per-language
  /// text, so printing the key raw put `forms.pr.description` on the form under Arabic chrome;
  /// the web reads the same key through its catalogue and shows "What is needed" / "المطلوب".
  ///
  /// When the type has no text and the catalogue has no entry, the label is left empty on purpose.
  /// A key on screen looks plausible and ships; a missing label looks wrong and gets fixed, and the
  /// log names the type and the field so it can be found without opening every form.
  String _fieldLabel(PayloadDto f) {
    final own = '${(t.isAr ? f.value('labelAr') : f.value('labelEn')) ?? ''}'.trim();
    if (own.isNotEmpty) return own;
    final key = '${f.value('labelKey') ?? ''}'.trim();
    final word = key.isEmpty ? '' : t(key);
    if (word.isNotEmpty && word != key) return word;
    debugPrint(
      'MISSING FIELD LABEL: type=${_type?['code']} field=${f.value('key')} '
      'key=${key.isEmpty ? '(none)' : key} - the type carries no ${t.isAr ? 'Arabic' : 'English'} '
      'label and the catalogue has no entry, so the field is shown without one',
    );
    return '';
  }
}
