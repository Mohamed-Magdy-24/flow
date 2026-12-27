import 'dart:collection';

/// Typed boundary object for a decoded server payload.
///
/// Repositories return [PayloadDto] (or a feature DTO built from one) to
/// cubits, and cubits hand it to the UI. The raw JSON map stays private to
/// this class; display reads go through the typed accessors below so the
/// presentation layer never owns `Map<String, dynamic>` boundaries.
final class PayloadDto extends MapBase<String, dynamic> {
  const PayloadDto([this._values = const {}]);

  const PayloadDto.empty() : _values = const {};

  final Map<String, dynamic> _values;

  /// Wraps any decoded JSON value; non-objects become an empty DTO.
  factory PayloadDto.fromJson(Object? value) => PayloadDto.fromDynamic(value);
  factory PayloadDto.fromDynamic(Object? value) {
    if (value is PayloadDto) return value;
    if (value is Map) {
      return PayloadDto(value.map((k, v) => MapEntry(k.toString(), v)));
    }
    return const PayloadDto.empty();
  }

  factory PayloadDto.from(Object? value) => PayloadDto.fromDynamic(value);

  static List<PayloadDto> listFromDynamic(Object? value) =>
      value is List ? value.map(PayloadDto.fromDynamic).toList() : const [];

  @override
  dynamic operator [](Object? key) {
    final value = _values[key];
    if (value is PayloadDto) return value;
    if (value is Map) return PayloadDto.fromDynamic(value);
    if (value is List && value.any((e) => e is Map)) {
      return PayloadDto.listFromDynamic(value);
    }
    return value;
  }
  @override
  void operator []=(String key, dynamic value) => _values[key] = value;

  @override
  Iterable<String> get keys => _values.keys;

  @override
  void addAll(Object? other) => _values.addAll(
    other is PayloadDto ? other._values : PayloadDto.fromDynamic(other)._values,
  );

  @override
  dynamic remove(Object? key) => _values.remove(key);

  @override
  void clear() => _values.clear();

  @override
  dynamic putIfAbsent(String key, dynamic Function() ifAbsent) =>
      _values.putIfAbsent(key, ifAbsent);

  PayloadDto merge(PayloadDto other) =>
      PayloadDto({..._values, ...other._values});

  PayloadDto copyWith(Map<String, dynamic> updates) =>
      PayloadDto({..._values, ...updates});

  /// Nested object under [key], empty when absent or not an object.
  PayloadDto dto(String key) => PayloadDto.fromDynamic(_values[key]);

  /// Object list under [key], empty when the server left it out.
  List<PayloadDto> list(String key) => listFromDynamic(_values[key]);

  List<dynamic> rawList(String key) =>
      _values[key] is List ? List<dynamic>.of(_values[key] as List) : const [];

  List<String> strings(String key) =>
      rawList(key).map((e) => e.toString()).toList();

  String? string(String key) => _values[key]?.toString();
  String stringOr(String key, [String fallback = '']) =>
      string(key) ?? fallback;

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

  /// Display-ready text for [key]; calculations stay on the DTO.
  bool hasValue(String key) => _values[key] != null;
  List<dynamic>? rawList(String key) => _values[key] as List<dynamic>?;
  List<PayloadDto> dtos(String key) => PayloadDto.listFromJson(_values[key]);
  PayloadDto child(String key) => PayloadDto.fromJson(_values[key]);
  PayloadDto? childOrNull(String key) =>
      _values[key] == null ? null : PayloadDto.fromJson(_values[key]);
  String display(String key, [String fallback = '—']) {
    final v = string(key);
    return (v == null || v.isEmpty) ? fallback : v;
  }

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
