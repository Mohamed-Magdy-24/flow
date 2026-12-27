import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_payload_rows.dart';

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

  factory DocumentFieldsDto.fromDocument(PayloadDto doc, Strings t) {
    final fields = payloadRows(doc.value('fields'));
    final payload = doc.dto('payload');
    return DocumentFieldsDto([
      DocumentFieldRowDto(
        label: t('commonFactory'),
        value: Strings.ltr('${doc.value('siteCode') ?? ''}'),
      ),
      DocumentFieldRowDto(
        label: t('commonType'),
        value: Strings.ltr('${doc.value('typeCode') ?? ''}'),
      ),
      DocumentFieldRowDto(
        label: t('detailCreatedAt'),
        value: !doc.hasValue('createdAt')
            ? ''
            : formatTimestamp('${doc.value('createdAt')}', isAr: t.isAr),
      ),
      for (final entry in payload.entries)
        DocumentFieldRowDto(
          label: _label(fields, entry.key, t),
          value: _value(entry.value, t),
        ),
    ]);
  }

  final List<DocumentFieldRowDto> rows;

  static String _label(List<PayloadDto> fields, String key, Strings t) {
    for (final field in fields) {
      if ('${field.value('key')}' != key) continue;
      final own = t.isAr
          ? field.value('labelAr') ?? field.value('labelEn')
          : field.value('labelEn') ?? field.value('labelAr');
      if (own != null && '$own'.isNotEmpty) return '$own';
      final labelKey = field.value('labelKey');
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

  factory DocumentStatusListDto.fromDocument(PayloadDto doc, Strings t) {
    final current = doc.dto('currentStatus');
    return DocumentStatusListDto([
      for (final status in payloadRows(doc.value('statuses')))
        DocumentStatusDto(
          label: _label(status, t),
          current: '${status.value('code')}' == '${current.value('code')}',
        ),
    ]);
  }

  final List<DocumentStatusDto> statuses;

  bool get isEmpty => statuses.isEmpty;

  static String _label(PayloadDto status, Strings t) {
    final own = t.isAr
        ? status.value('nameAr') ?? status.value('nameEn')
        : status.value('nameEn') ?? status.value('nameAr');
    if (own != null && '$own'.isNotEmpty) return '$own';
    // A stage has no name of its own: it is "Stage 3", the words the
    // web uses for it, never a code.
    if (status.value('kind') == 'stage' && status.hasValue('stepNo')) {
      return t('docadmin.stage').replaceAll('{n}', '${status.value('stepNo')}');
    }
    return t('${status.value('code')}');
  }
}
