part of '../doc_type_editor_screen.dart';

class _F {
  _F(Map<String, dynamic> f)
    : key = TextEditingController(text: '${f['key'] ?? ''}'),
      en = TextEditingController(text: '${f['labelEn'] ?? f['key'] ?? ''}'),
      ar = TextEditingController(text: '${f['labelAr'] ?? f['key'] ?? ''}'),
      options = TextEditingController(
        text: ((f['options'] as List?) ?? const []).join(','),
      ),
      type = '${f['type'] ?? 'text'}',
      required = f['required'] == true,
      labelKey = '${f['labelKey'] ?? ''}',
      maxLength = (f['maxLength'] as num?)?.toInt();
  final TextEditingController key, en, ar, options;
  String type;
  bool required;
  final String labelKey;
  final int? maxLength;
}
