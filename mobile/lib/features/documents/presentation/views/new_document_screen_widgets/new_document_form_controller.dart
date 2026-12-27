import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/documents/data/draft_autosave_store.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_form_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_validation_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/new_document_screen_widgets/new_document_autosave.dart';

/// The new-document form's state and rules, apart from its widgets:
/// the chosen type and location, the controllers, the inline
/// refusals and the autosave. The widget rebuilds through [onChanged].
class NewDocumentFormController {
  NewDocumentFormController({
    required List<PayloadDto> types,
    required List<PayloadDto> sites,
    required this._autosaveStore,
    required this._ownerId,
    required this._isMounted,
    required this._onChanged,
  }) : types = types.map(DocumentTypeDto.fromPayload).toList(),
       sites = sites.map(DocumentSiteDto.fromPayload).toList() {
    siteId = this.sites.isEmpty
        ? null
        : this.sites
              .firstWhere(
                (site) => site.isDefault,
                orElse: () => this.sites.first,
              )
              .id;
    if (this.types.length == 1) type = this.types.first;
    summary.addListener(autosave.schedule);
    currency.addListener(autosave.schedule);
  }

  final List<DocumentTypeDto> types;
  final List<DocumentSiteDto> sites;
  final DraftAutosaveStore _autosaveStore;
  final String? _ownerId;
  final bool Function() _isMounted;
  final void Function() _onChanged;

  DocumentTypeDto? type;
  String? siteId;
  String? onBehalfId;
  final summary = TextEditingController();
  final amount = TextEditingController();
  final currency = TextEditingController(text: 'EGP');
  final _values = <String, TextEditingController>{};

  /// Inline refusals by field key, shown under the field itself.
  final errors = <String, String>{};
  final _fieldKeys = <String, GlobalKey>{};

  late final autosave = NewDocumentAutosave(
    store: _autosaveStore,
    ownerId: _ownerId,
    currentDraft: _currentDraft,
    isMounted: _isMounted,
    onAutosavedChanged: (_) => _onChanged(),
  );

  void dispose() {
    autosave.dispose();
    for (final controller in [summary, amount, currency, ..._values.values]) {
      controller.dispose();
    }
  }

  TextEditingController controllerFor(String key) => _values.putIfAbsent(
    key,
    () => TextEditingController()..addListener(autosave.schedule),
  );

  GlobalKey keyFor(String key) => _fieldKeys.putIfAbsent(key, GlobalKey.new);

  Map<String, String> get typedValues => {
    for (final entry in _values.entries) entry.key: entry.value.text,
  };

  LocalDraft _currentDraft() => LocalDraft(
    typeCode: type?.code,
    siteId: siteId,
    summary: summary.text,
    currency: currency.text.trim().toUpperCase(),
    values: newDocumentAutosavableValues(type?.fields ?? const [], typedValues),
    savedAt: DateTime.now(),
  );

  /// Puts back the non-sensitive part of a form this account left
  /// unfinished.
  Future<void> restore() async {
    final draft = await _autosaveStore.read(_ownerId);
    if (draft == null || draft.isEmpty || !_isMounted()) return;
    // Typing that started before the restore landed wins over the copy.
    if (summary.text.trim().isNotEmpty ||
        _values.values.any((c) => c.text.trim().isNotEmpty)) {
      return;
    }
    final restoredType = types
        .where((x) => x.code == draft.typeCode)
        .firstOrNull;
    if (restoredType != null) type = restoredType;
    if (sites.any((site) => site.id == draft.siteId)) siteId = draft.siteId;
    summary.text = draft.summary;
    if (draft.currency.trim().isNotEmpty) currency.text = draft.currency;
    for (final entry in draft.values.entries) {
      controllerFor(entry.key).text = entry.value;
    }
    autosave.markRestored();
    _onChanged();
  }

  String labelFor(NewDocumentFieldDto field, Strings t) => field.label(
    t,
    onMissingLabel: () {
      final key = '${field.labelKey ?? ''}'.trim();
      debugPrint(
        'MISSING FIELD LABEL: type=${type?.code} field=${field.key} '
        'key=${key.isEmpty ? '(none)' : key} - the type carries no '
        '${t.isAr ? 'Arabic' : 'English'} label and the catalogue has '
        'no entry, so the field is shown without one',
      );
    },
  );

  void clearError(String key) {
    if (errors.remove(key) != null) _onChanged();
  }

  void changeType(String? code) {
    type = types.firstWhere((x) => x.code == code);
    for (final value in _values.values) {
      value.clear();
    }
    errors.clear();
    _onChanged();
    autosave.schedule();
  }

  void changeSite(String? id) {
    siteId = id;
    _onChanged();
    autosave.schedule();
  }

  void fieldChanged(NewDocumentFieldDto field) {
    if (field.type == NewDocumentFieldType.select) {
      errors.remove(field.key);
      _onChanged();
      autosave.schedule();
    } else {
      clearError(field.key);
    }
  }

  bool validate() {
    final validation = NewDocumentValidationDto.check(
      type: type!,
      summary: summary.text,
      amountText: amount.text,
      currencyText: currency.text,
      values: typedValues,
    );
    errors
      ..clear()
      ..addAll(validation.errors);
    _onChanged();
    final first = validation.firstField;
    if (first != null) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        final ctx = _fieldKeys[first]?.currentContext;
        if (ctx != null) {
          Scrollable.ensureVisible(
            ctx,
            alignment: 0.15,
            duration: const Duration(milliseconds: 200),
          );
        }
      });
    }
    return validation.isValid;
  }
}
