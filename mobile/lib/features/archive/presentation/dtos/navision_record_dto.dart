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
  NavisionEditFieldsDto get editFields =>
      NavisionEditFieldsDto.fromFields(fields);

  /// The editor's starting values for a new record shaped like this one.
  NavisionEditFieldsDto get blankFields =>
      NavisionEditFieldsDto.fromFields(fields, blank: true);
}

/// The editor's values for one Navision record, keyed by field name.
/// Callers pass this typed value around; the raw map stays inside and
/// only crosses to the payload at the write boundary.
class NavisionEditFieldsDto {
  const NavisionEditFieldsDto(this._values);

  const NavisionEditFieldsDto.empty() : _values = const {};

  factory NavisionEditFieldsDto.fromFields(
    List<NavisionFieldDto> fields, {
    bool blank = false,
  }) => NavisionEditFieldsDto({
    for (final field in fields) field.name: blank ? '' : field.value,
  });

  final Map<String, String> _values;

  /// Field name and editor value pairs, in record order.
  Iterable<MapEntry<String, String>> get entries => _values.entries;

  /// The editor value for [name], or null when the record has no such field.
  String? operator [](String name) => _values[name];

  /// Only the fields the editor left filled.
  NavisionEditFieldsDto get filled => NavisionEditFieldsDto({
    for (final entry in _values.entries)
      if (entry.value.isNotEmpty) entry.key: entry.value,
  });

  /// The JSON object for the write payload.
  Object get asJson => _values;
}

/// One write back to Navision: create, update or delete a record. The
/// payload shape is built here, once, at the repository boundary.
class NavisionWriteDto {
  const NavisionWriteDto({
    required this.action,
    this.key,
    this.values = const NavisionEditFieldsDto.empty(),
  });

  const NavisionWriteDto.delete(String recordKey)
    : action = 'delete',
      key = recordKey,
      values = const NavisionEditFieldsDto.empty();

  /// A new record (empty [recordKey]) or an edited one, carrying only
  /// the fields the editor left filled.
  factory NavisionWriteDto.save(
    String recordKey,
    NavisionEditFieldsDto edited,
  ) => NavisionWriteDto(
    action: recordKey.isEmpty ? 'create' : 'update',
    key: recordKey.isEmpty ? null : recordKey,
    values: edited.filled,
  );

  final String action;
  final String? key;
  final NavisionEditFieldsDto values;

  Map<String, Object?> toPayload() => {
    'action': action,
    if (key != null) 'key': key,
    if (action != 'delete') 'values': values.asJson,
  };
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
