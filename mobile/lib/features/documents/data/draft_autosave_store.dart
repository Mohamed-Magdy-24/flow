import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_form_dto.dart';

import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flow_mobile/features/documents/domain/entities/field_values.dart';

/// A new-document form kept on the device while it is being filled, so
/// leaving the screen -- or the app being killed -- does not lose the typing.
///
/// Only the non-sensitive part is kept: the chosen type and factory, the
/// summary, the currency, and text/select/date field values. Figures are
/// never autosaved (the amount and number fields stay out), nor is the
/// person a paper is raised for, nor any field whose name says it holds a
/// credential, an account, a salary or an identity number. What is kept
/// lives in the platform keystore, scoped to the account that typed it, and
/// expires after a week.
class LocalDraft {
  const LocalDraft({
    required this.typeCode,
    required this.siteId,
    required this.summary,
    required this.currency,
    required this.values,
    required this.savedAt,
  });
  final String? typeCode;
  final String? siteId;
  final String summary;
  final String currency;

  /// Field key to typed text, already filtered to the non-sensitive fields.
  final FieldValues values;
  final DateTime savedAt;

  bool get isEmpty =>
      summary.trim().isEmpty && values.values.every((v) => v.trim().isEmpty);

  /// The stored form read back; a field the store left out reads as
  /// it did before, never invented beyond the currency's default.
  factory LocalDraft.fromPayload(PayloadDto decoded, DateTime savedAt) =>
      LocalDraft(
        typeCode: decoded.string('typeCode'),
        siteId: decoded.string('siteId'),
        summary: '${decoded.value('summary') ?? ''}',
        currency: '${decoded.value('currency') ?? 'EGP'}',
        values: FieldValues({
          for (final e in PayloadDto.fromDynamic(
            decoded.value('values'),
          ).entries)
            e.key: '${e.value}',
        }),
        savedAt: savedAt,
      );
}

abstract interface class DraftAutosaveStore {
  Future<LocalDraft?> read(String? ownerId);
  Future<void> write(String? ownerId, LocalDraft draft);
  Future<void> clear(String? ownerId);
}

final _sensitiveKey = RegExp(
  r'password|passwd|secret|token|iban|account|salary|national|passport|tax|phone|email|signature|pin|cvv|card',
  caseSensitive: false,
);

/// Whether a form field's value may be autosaved. Figures (number fields)
/// and anything named like a credential or an identity stay out, whatever
/// type the field declares.
bool autosavableField(NewDocumentFieldDto field) {
  if (field.key.isEmpty || _sensitiveKey.hasMatch(field.key)) return false;
  return switch (field.type) {
    NewDocumentFieldType.text ||
    NewDocumentFieldType.longtext ||
    NewDocumentFieldType.select ||
    NewDocumentFieldType.date => true,
    NewDocumentFieldType.number || NewDocumentFieldType.other => false,
  };
}

/// The values worth keeping from [typed], given the type's [fields]: only
/// autosavable fields, bounded so a pasted essay cannot bloat the keystore.
FieldValues autosavableValues(
  List<NewDocumentFieldDto> fields,
  FieldValues typed,
) {
  final out = <String, String>{};
  for (final field in fields) {
    if (!autosavableField(field)) continue;
    final value = typed[field.key]?.trim() ?? '';
    if (value.isEmpty) continue;
    out[field.key] = value.length > 2000 ? value.substring(0, 2000) : value;
    if (out.length >= 50) break;
  }
  return FieldValues(out);
}

class SecureDraftAutosaveStore implements DraftAutosaveStore {
  const SecureDraftAutosaveStore();
  static const _storage = FlutterSecureStorage();
  static const _maxAge = Duration(days: 7);

  String _key(String? ownerId) =>
      'new_document_draft:${ownerId ?? 'anonymous'}';

  @override
  Future<LocalDraft?> read(String? ownerId) async {
    try {
      final raw = await _storage.read(key: _key(ownerId));
      if (raw == null) return null;
      final decoded = PayloadDto.fromDynamic(jsonDecode(raw));
      final savedAt =
          DateTime.tryParse('${decoded.value('savedAt') ?? ''}') ??
          DateTime.fromMillisecondsSinceEpoch(0);
      if (DateTime.now().difference(savedAt) > _maxAge) {
        await clear(ownerId);
        return null;
      }
      return LocalDraft.fromPayload(decoded, savedAt);
    } catch (_) {
      // Unreadable local state must never block the form.
      return null;
    }
  }

  @override
  Future<void> write(String? ownerId, LocalDraft draft) => _storage.write(
    key: _key(ownerId),
    value: jsonEncode({
      'typeCode': draft.typeCode,
      'siteId': draft.siteId,
      'summary': draft.summary.length > 300
          ? draft.summary.substring(0, 300)
          : draft.summary,
      'currency': draft.currency,
      'values': draft.values.toJson(),
      'savedAt': draft.savedAt.toIso8601String(),
    }),
  );

  @override
  Future<void> clear(String? ownerId) => _storage.delete(key: _key(ownerId));
}
