part of '../doc_type_editor_screen.dart';

class _F {
  _F(PayloadDto f)
    : key = TextEditingController(text: '${f['key'] ?? ''}'),
      en = TextEditingController(text: '${f['labelEn'] ?? f['key'] ?? ''}'),
      ar = TextEditingController(text: '${f['labelAr'] ?? f['key'] ?? ''}'),
      options = TextEditingController(
        text: ((f['options'] as List?) ?? const []).join(','),
      ),
      type = '${f['type'] ?? 'text'}',
      required = f.boolean('required') == true,
      labelKey = '${f['labelKey'] ?? ''}',
      maxLength = (f.number('maxLength'))?.toInt();
  final TextEditingController key, en, ar, options;
  String type;
  bool required;
  final String labelKey;
  final int? maxLength;
}
