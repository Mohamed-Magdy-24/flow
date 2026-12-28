import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/domain/site_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';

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
    this.labelAr,
    this.labelEn,
    this.labelKey,
  });

  factory NewDocumentFieldDto.fromPayload(PayloadDto field) =>
      NewDocumentFieldDto(
        key: '${field.value('key') ?? ''}',
        type: NewDocumentFieldType.fromWire(field.value('type')),
        required: field.boolean('required'),
        options: field.strings('options'),
        labelAr: field.value('labelAr'),
        labelEn: field.value('labelEn'),
        labelKey: field.value('labelKey'),
      );

  final String key;
  final NewDocumentFieldType type;
  final bool required;
  final List<String> options;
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

  /// The same type from the shell catalogue's typed row, whose form
  /// schema is parsed here at the documents boundary instead of being
  /// rebuilt into a payload for the route to carry.
  factory DocumentTypeDto.fromCatalog({
    required String code,
    required Object? nameAr,
    required Object? nameEn,
    required Object? minAttachments,
    required Object? formSchema,
  }) {
    final schema = PayloadDto.fromDynamic(formSchema);
    final minimum = minAttachments is num
        ? minAttachments
        : num.tryParse('${minAttachments ?? ''}');
    return DocumentTypeDto(
      code: code,
      nameAr: nameAr,
      nameEn: nameEn,
      minAttachments: minimum?.toInt() ?? 0,
      amountRequired: schema.value('amountRequired') == true,
      fields: schema
          .rows('fields')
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

  /// The shell's location row as the form takes it. The shell row
  /// carries no default flag, so none is invented here.
  factory DocumentSiteDto.fromSite(SiteDto site) => DocumentSiteDto(
    id: site.id,
    nameAr: site.nameAr,
    nameEn: site.nameEn,
    isDefault: false,
  );

  final String? id;
  final Object? nameAr;
  final Object? nameEn;
  final bool isDefault;

  String name(Strings t) => '${t.isAr ? nameAr : nameEn}';
}
