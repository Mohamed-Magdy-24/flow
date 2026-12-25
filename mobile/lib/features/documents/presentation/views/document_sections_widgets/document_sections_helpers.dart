part of '../document_sections.dart';

List<JsonMap> _maps(Object? value) => (value as List<dynamic>? ?? const [])
    .whereType<Map>()
    .map((e) => Map<String, dynamic>.from(e))
    .toList();
