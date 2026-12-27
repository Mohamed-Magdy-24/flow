import 'package:flow_mobile/core/domain/payload_dto.dart';

/// One field of a Navision record, as printed and as edited.
class NavisionFieldDto {
  const NavisionFieldDto({required this.name, required this.value});

  final String name;
  final String value;

  String get line => '$name: $value';
}

/// One Navision record: its key and its fields. A record whose fields the
/// server did not send as an object reads as a record with no fields,
/// instead of crashing the mirror.
class NavisionRecordDto {
  const NavisionRecordDto({required this.key, required this.fields});

  factory NavisionRecordDto.fromPayload(PayloadDto record) {
    final fields = record.value('fields');
    return NavisionRecordDto(
      key: '${record.value('key')}',
      fields: fields is Map
          ? [
              for (final entry in fields.entries)
                NavisionFieldDto(name: '${entry.key}', value: '${entry.value}'),
            ]
          : const [],
    );
  }

  final String key;
  final List<NavisionFieldDto> fields;

  /// The fields the card prints; the rest stay in the editor.
  List<NavisionFieldDto> get printedFields => fields.take(6).toList();

  /// The editor's starting values for this record.
  Map<String, String> get editFields => {
    for (final field in fields) field.name: field.value,
  };

  /// The editor's starting values for a new record shaped like this one.
  Map<String, String> get blankFields => {
    for (final field in fields) field.name: '',
  };
}

/// One write back to Navision: create, update or delete a record. The
/// payload shape is built here, once, at the repository boundary.
class NavisionWriteDto {
  const NavisionWriteDto({
    required this.action,
    this.key,
    this.values = const {},
  });

  const NavisionWriteDto.delete(String recordKey)
    : action = 'delete',
      key = recordKey,
      values = const {};

  /// A new record (empty [recordKey]) or an edited one, carrying only
  /// the fields the editor left filled.
  factory NavisionWriteDto.save(String recordKey, Map<String, String> edited) =>
      NavisionWriteDto(
        action: recordKey.isEmpty ? 'create' : 'update',
        key: recordKey.isEmpty ? null : recordKey,
        values: {
          for (final entry in edited.entries)
            if (entry.value.isNotEmpty) entry.key: entry.value,
        },
      );

  final String action;
  final String? key;
  final Map<String, String> values;

  PayloadDto toPayload() => PayloadDto({
    'action': action,
    if (key != null) 'key': key,
    if (action != 'delete') 'values': values,
  });
}

/// The Navision modules answer: its records, and whether NAV lets this
/// sign-in write them back.
class NavisionRecordsDto {
  const NavisionRecordsDto({required this.records, required this.writable});

  factory NavisionRecordsDto.fromPayload(PayloadDto result) =>
      NavisionRecordsDto(
        records: [
          for (final record in result.list('items'))
            NavisionRecordDto.fromPayload(record),
        ],
        writable: result.boolean('writable'),
      );

  final List<NavisionRecordDto> records;
  final bool writable;
}
