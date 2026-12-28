/// Typed boundary object for a decoded server payload.
///
/// Repositories parse a payload into a feature DTO at the boundary;
/// cubits and widgets only ever hold that typed DTO. The raw JSON map
/// stays private to this class: it is not a map, there is no indexing
/// and no mutation, only the typed readings below, so the presentation
/// layer never owns a `Map<String, dynamic>` boundary.
final class PayloadDto {
  const PayloadDto([this._values = const {}]);

  const PayloadDto.empty() : _values = const {};

  final Map<String, dynamic> _values;

  /// Wraps any decoded JSON value; non-objects become an empty DTO.
  factory PayloadDto.fromDynamic(Object? value) {
    if (value is PayloadDto) return value;
    if (value is Map) {
      return PayloadDto(value.map((k, v) => MapEntry(k.toString(), v)));
    }
    return const PayloadDto.empty();
  }

  static List<PayloadDto> listFromDynamic(Object? value) =>
      value is List ? value.map(PayloadDto.fromDynamic).toList() : const [];

  Iterable<String> get keys => _values.keys;

  bool get isEmpty => _values.isEmpty;

  bool get isNotEmpty => _values.isNotEmpty;

  /// Every entry exactly as sent, for an open-shaped object that must
  /// ride through whole (a paper's form values, a node's config).
  Iterable<MapEntry<String, dynamic>> get entries => _values.entries;

  /// Nested object under [key], empty when absent or not an object.
  PayloadDto dto(String key) => PayloadDto.fromDynamic(_values[key]);

  /// Object list under [key], empty when the server left it out.
  List<PayloadDto> list(String key) => listFromDynamic(_values[key]);

  /// The object rows of the list under [key]. A row that is not an
  /// object is skipped, never a crash and never an invented empty row;
  /// [list] is for answers where every row counts, readable or not.
  List<PayloadDto> rows(String key) {
    final value = _values[key];
    return value is List
        ? value
              .whereType<Map<String, Object?>>()
              .map(PayloadDto.fromDynamic)
              .toList()
        : const [];
  }

  List<dynamic> rawList(String key) =>
      _values[key] is List ? List<dynamic>.of(_values[key] as List) : const [];

  List<String> strings(String key) =>
      rawList(key).map((e) => e.toString()).toList();

  dynamic value(String key) => _values[key];
  String? string(String key) => _values[key]?.toString();
  String stringOr(String key, [String fallback = '']) =>
      string(key) ?? fallback;

  /// Text under [key]; absent and empty both read as null, so a piece
  /// the server left out stays hidden instead of printing blank.
  String? text(String key) {
    final value = string(key);
    return (value == null || value.isEmpty) ? null : value;
  }

  num? number(String key) {
    final v = _values[key];
    return v is num ? v : num.tryParse('${v ?? ''}');
  }

  int? integer(String key) => number(key)?.toInt();
  double? decimal(String key) => number(key)?.toDouble();

  bool boolean(String key) {
    final v = _values[key];
    return v == true || v == 1 || v == 'true' || v == '1';
  }

  bool hasValue(String key) => _values[key] != null;
  PayloadDto? childOrNull(String key) =>
      _values[key] == null ? null : PayloadDto.fromDynamic(_values[key]);
  Map<String, dynamic> toJson() => Map<String, dynamic>.of(_values);

  @override
  bool operator ==(Object other) =>
      other is PayloadDto && _deepEquals(_values, other._values);

  @override
  int get hashCode => _deepHash(_values);

  @override
  String toString() => 'PayloadDto($_values)';

  static bool _deepEquals(Object? a, Object? b) {
    if (a is Map && b is Map) {
      return a.length == b.length &&
          a.keys.every((k) => b.containsKey(k) && _deepEquals(a[k], b[k]));
    }
    if (a is List && b is List) {
      return a.length == b.length &&
          List.generate(
            a.length,
            (i) => i,
          ).every((i) => _deepEquals(a[i], b[i]));
    }
    return a == b;
  }

  static int _deepHash(Object? v) {
    if (v is Map) {
      final keys = v.keys.map((k) => k.toString()).toList()..sort();
      return Object.hashAll(keys.map((k) => Object.hash(k, _deepHash(v[k]))));
    }
    if (v is List) return Object.hashAll(v.map(_deepHash));
    return v.hashCode;
  }
}
