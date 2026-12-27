part of '../doc_type_editor_screen.dart';

class _F {
  _F(PayloadDto f)
    : key = TextEditingController(text: '${f.value('key') ?? ''}'),
      en = TextEditingController(text: '${f.value('labelEn') ?? f.value('key') ?? ''}'),
      ar = TextEditingController(text: '${f.value('labelAr') ?? f.value('key') ?? ''}'),
      options = TextEditingController(
        text: ((f.value('options') as List?) ?? const []).join(','),
      ),
      type = '${f.value('type') ?? 'text'}',
      required = f.boolean('required') == true,
      labelKey = '${f.value('labelKey') ?? ''}',
      maxLength = (f.number('maxLength'))?.toInt();
  final TextEditingController key, en, ar, options;
  String type;
  bool required;
  final String labelKey;
  final int? maxLength;
}
