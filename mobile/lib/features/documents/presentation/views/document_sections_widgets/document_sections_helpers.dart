part of '../document_sections.dart';

List<PayloadDto> _maps(Object? value) => (value as List<dynamic>? ?? const [])
    .whereType<Map<String, Object?>>()
    .map((e) => PayloadDto.fromDynamic(e))
    .toList();
