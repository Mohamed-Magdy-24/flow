import 'package:flow_mobile/core/domain/payload_dto.dart';

/// The settings feature's typed view of one server answer.
///
/// Repositories wrap the transport payload in this reader at the boundary
/// and every settings DTO/entity parses from it. Unlike the transport
/// payload it is not a map: there is no indexing, no mutation and no
/// `dynamic` escape, only the typed readings below, each keeping the
/// exact fallback the screens have always relied on. A value the server
/// sent verbatim (an expiry stamp, a placement anchor) is read with
/// [value] as [Object?] and carried through untouched; an open-shaped
/// object that must ride through a save whole (a cycle node's config,
/// unknown keys included) is copied out with [toJson].
final class SettingsPayload {
  const SettingsPayload(this._payload);

  const SettingsPayload.empty() : _payload = const PayloadDto.empty();

  final PayloadDto _payload;

  /// Text under [key], null when the server sent none.
  String? string(String key) => _payload.string(key);

  /// Text under [key], [fallback] when the server sent none.
  String stringOr(String key, [String fallback = '']) =>
      _payload.stringOr(key, fallback);

  /// The truthy reading: true, 1, 'true' and '1' count, nothing else.
  bool boolean(String key) => _payload.boolean(key);

  int? integer(String key) => _payload.integer(key);

  double? decimal(String key) => _payload.decimal(key);

  num? number(String key) => _payload.number(key);

  /// Every entry under [key] as text, empty when the server sent no list.
  List<String> strings(String key) => _payload.strings(key);

  /// Whether the server sent anything at all under [key].
  bool hasValue(String key) => _payload.hasValue(key);

  /// The value exactly as sent, for fields carried through verbatim.
  Object? value(String key) => _payload.value(key);

  /// Entries under [key] exactly as sent, empty when there is no list.
  List<Object?> rawList(String key) => _payload.rawList(key);

  /// Nested object under [key], empty when absent or not an object.
  SettingsPayload dto(String key) => SettingsPayload(_payload.dto(key));

  /// Nested object under [key], null when the server sent none.
  SettingsPayload? childOrNull(String key) {
    final child = _payload.childOrNull(key);
    return child == null ? null : SettingsPayload(child);
  }

  /// Object list under [key], empty when the server left it out.
  List<SettingsPayload> list(String key) => [
    for (final row in _payload.list(key)) SettingsPayload(row),
  ];

  /// This object exactly as sent, as a copy the caller may overlay
  /// edited keys onto before saving it back; the reader itself and
  /// the answer it came from stay untouched.
  Map<String, Object?> toJson() => _payload.toJson();
}
