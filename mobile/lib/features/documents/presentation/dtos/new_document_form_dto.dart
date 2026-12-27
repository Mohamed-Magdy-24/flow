import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_payload_rows.dart';

/// The kind of one form field, as the document type declares it.
enum NewDocumentFieldType {
  text,
  longtext,
  number,
  select,
  date,
  other;

  static NewDocumentFieldType fromWire(Object? raw) => switch (raw) {
    'text' => NewDocumentFieldType.text,
    'longtext' => NewDocumentFieldType.longtext,
    'number' => NewDocumentFieldType.number,
    'select' => NewDocumentFieldType.select,
    'date' => NewDocumentFieldType.date,
    _ => NewDocumentFieldType.other,
  };
}

/// One field of a document type's form, parsed once.
class NewDocumentFieldDto {
  const NewDocumentFieldDto({
    required this.key,
    required this.type,
    required this.required,
    required this.options,
    required this.payload,
    this.labelAr,
    this.labelEn,
    this.labelKey,
  });

  factory NewDocumentFieldDto.fromPayload(PayloadDto field) =>
      NewDocumentFieldDto(
        key: '${field.value('key')}',
        type: NewDocumentFieldType.fromWire(field.value('type')),
        required: field.boolean('required'),
        options: [
          for (final option
              in (field.value('options') as List<dynamic>? ?? const []))
            '$option',
        ],
        payload: field,
        labelAr: field.value('labelAr'),
        labelEn: field.value('labelEn'),
        labelKey: field.value('labelKey'),
      );

  final String key;
  final NewDocumentFieldType type;
  final bool required;
  final List<String> options;

  /// The untouched field payload, for the autosave sensitivity check.
  final PayloadDto payload;
  final Object? labelAr;
  final Object? labelEn;
  final Object? labelKey;

  /// A field's label is the type's own text for this language when the
  /// type carries it, and otherwise the catalogue entry its key names.
  /// When neither exists the label is left empty on purpose: a key on
  /// screen looks plausible and ships; a missing label looks wrong and
  /// gets fixed. [onMissingLabel] names the field in the log.
  String label(Strings t, {required void Function() onMissingLabel}) {
    final own = '${(t.isAr ? labelAr : labelEn) ?? ''}'.trim();
    if (own.isNotEmpty) return own;
    final key = '${labelKey ?? ''}'.trim();
    final word = key.isEmpty ? '' : t(key);
    if (word.isNotEmpty && word != key) return word;
    onMissingLabel();
    return '';
  }

  String optionLabel(String option, Strings t) =>
      t('opt.$option') == 'opt.$option' ? option : t('opt.$option');
}

/// One document type the account may raise, with its form.
class DocumentTypeDto {
  const DocumentTypeDto({
    required this.code,
    required this.nameAr,
    required this.nameEn,
    required this.minAttachments,
    required this.amountRequired,
    required this.fields,
  });

  factory DocumentTypeDto.fromPayload(PayloadDto type) {
    final schema = type.dto('formSchema');
    return DocumentTypeDto(
      code: type.string('code'),
      nameAr: type.value('nameAr'),
      nameEn: type.value('nameEn'),
      minAttachments: (type.number('minAttachments'))?.toInt() ?? 0,
      amountRequired: schema.value('amountRequired') == true,
      fields: payloadRows(schema.value('fields'))
          .map(NewDocumentFieldDto.fromPayload)
          .toList(),
    );
  }

  final String? code;
  final Object? nameAr;
  final Object? nameEn;
  final int minAttachments;
  final bool amountRequired;
  final List<NewDocumentFieldDto> fields;

  String name(Strings t) => '${t.isAr ? nameAr : nameEn}';
}

/// One location the paper can be raised at.
class DocumentSiteDto {
  const DocumentSiteDto({
    required this.id,
    required this.nameAr,
    required this.nameEn,
    required this.isDefault,
  });

  factory DocumentSiteDto.fromPayload(PayloadDto site) => DocumentSiteDto(
    id: site.string('id'),
    nameAr: site.value('nameAr'),
    nameEn: site.value('nameEn'),
    isDefault: site.boolean('isDefault'),
  );

  final String? id;
  final Object? nameAr;
  final Object? nameEn;
  final bool isDefault;

  String name(Strings t) => '${t.isAr ? nameAr : nameEn}';
}
