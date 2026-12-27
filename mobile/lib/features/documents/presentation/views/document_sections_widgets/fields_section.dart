part of '../document_sections.dart';

/// The paper's own fields, labelled with the names its document type gives them. The labels travel
/// with the paper, so the phone never guesses a translation key the way a second catalogue would.
class FieldsSection extends StatelessWidget {
  const FieldsSection({super.key, required this.doc, required this.t});
  final PayloadDto doc;
  final Strings t;

  String _label(String key) {
    final fields = _maps(doc.value('fields'));
    for (final f in fields) {
      if ('${f.value('key')}' != key) continue;
      final own = t.isAr
          ? f.value('labelAr') ?? f.value('labelEn')
          : f.value('labelEn') ?? f.value('labelAr');
      if (own != null && '$own'.isNotEmpty) return '$own';
      final labelKey = f.value('labelKey');
      if (labelKey != null) return t('$labelKey');
    }
    return key;
  }

  /// The web's rule: an option is shown by its translated name, and a value nobody named is shown
  /// as it was stored rather than as a made-up word.
  String _value(Object? raw) {
    final text = '$raw';
    if (raw is! String || text.isEmpty) return text;
    final key = 'forms.options.$text';
    final named = t(key);
    return named == key ? text : named;
  }

  @override
  Widget build(BuildContext context) {
    final payload = PayloadDto.fromDynamic(doc.value('payload'));
    final rows = <Widget>[
      _DetailRow(t('commonFactory'), Strings.ltr('${doc.value('siteCode') ?? ''}')),
      _DetailRow(t('commonType'), Strings.ltr('${doc.value('typeCode') ?? ''}')),
      _DetailRow(
        t('detailCreatedAt'),
        !doc.hasValue('createdAt')
            ? ''
            : formatTimestamp('${doc.value('createdAt')}', isAr: t.isAr),
      ),
      for (final entry in payload.entries)
        _DetailRow(_label(entry.key), _value(entry.value)),
    ];
    return _Section(t('detailTabsDetails'), LucideIcons.list, rows);
  }
}
