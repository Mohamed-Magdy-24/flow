part of '../document_sections.dart';

List<PayloadDto> _maps(Object? value) => (value as List<dynamic>? ?? const [])
    .whereType<Map>()
    .map((e) => PayloadDto.fromDynamic(e))
    .toList();
