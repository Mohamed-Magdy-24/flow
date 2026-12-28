import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_record_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_record_options_dto.dart';

/// One labelled fact of the paper, display-ready.
class DocumentFieldRowDto {
  const DocumentFieldRowDto({required this.label, required this.value});

  final String label;
  final String value;
}

/// The paper's own fields, labelled with the names its document type
/// gives them. The labels travel with the paper, so the phone never
/// guesses a translation key the way a second catalogue would.
class DocumentFieldsDto {
  const DocumentFieldsDto(this.rows);

  factory DocumentFieldsDto.fromDocument(DocumentRecordDto doc, Strings t) {
    return DocumentFieldsDto([
      DocumentFieldRowDto(
        label: t('commonFactory'),
        value: Strings.ltr(doc.siteCode ?? ''),
      ),
      DocumentFieldRowDto(
        label: t('commonType'),
        value: Strings.ltr(doc.typeCode ?? ''),
      ),
      DocumentFieldRowDto(
        label: t('detailCreatedAt'),
        value: doc.createdAt == null
            ? ''
            : formatTimestamp('${doc.createdAt}', isAr: t.isAr),
      ),
      for (final entry in doc.payloadValues.entries)
        DocumentFieldRowDto(
          label: _label(doc.fields, entry.key, t),
          value: _value(entry.value, t),
        ),
    ]);
  }

  final List<DocumentFieldRowDto> rows;

  static String _label(
    List<DocumentFieldDefinitionDto> fields,
    String key,
    Strings t,
  ) {
    for (final field in fields) {
      if ('${field.key}' != key) continue;
      final own = t.isAr
          ? field.labelAr ?? field.labelEn
          : field.labelEn ?? field.labelAr;
      if (own != null && '$own'.isNotEmpty) return '$own';
      final labelKey = field.labelKey;
      if (labelKey != null) return t('$labelKey');
    }
    return key;
  }

  /// The web's rule: an option is shown by its translated name, and a
  /// value nobody named is shown as it was stored rather than as a
  /// made-up word.
  static String _value(Object? raw, Strings t) {
    final text = '$raw';
    if (raw is! String || text.isEmpty) return text;
    final key = 'forms.options.$text';
    final named = t(key);
    return named == key ? text : named;
  }
}

/// One status the type can reach, and whether the paper stands on it.
class DocumentStatusDto {
  const DocumentStatusDto({required this.label, required this.current});

  final String label;
  final bool current;
}

/// Every status the type can reach, with the one the paper is standing
/// on marked, like the web's status list. The words come from the
/// type's own list, not from a fixed set in the app.
class DocumentStatusListDto {
  const DocumentStatusListDto(this.statuses);

  factory DocumentStatusListDto.fromDocument(DocumentRecordDto doc, Strings t) {
    return DocumentStatusListDto([
      for (final status in doc.statuses)
        DocumentStatusDto(
          label: _label(status, t),
          current: '${status.code}' == '${doc.currentStatusCode}',
        ),
    ]);
  }

  final List<DocumentStatusDto> statuses;

  bool get isEmpty => statuses.isEmpty;

  static String _label(DocumentStatusOptionDto status, Strings t) {
    final own = t.isAr
        ? status.nameAr ?? status.nameEn
        : status.nameEn ?? status.nameAr;
    if (own != null && '$own'.isNotEmpty) return '$own';
    // A stage has no name of its own: it is "Stage 3", the words the
    // web uses for it, never a code.
    if (status.kind == 'stage' && status.stepNo != null) {
      return t('docadmin.stage').replaceAll('{n}', '${status.stepNo}');
    }
    return t('${status.code}');
  }
}
