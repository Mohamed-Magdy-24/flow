/// The server's effective-capability map as typed readings, parsed once
/// at the boundary that received it. Screens and route arguments carry
/// this, never the raw payload; the boolean reading is the payload's own
/// (a literal true, 1, or the words for them all count).
final class EffectiveCapabilitiesDto {
  const EffectiveCapabilitiesDto(this._values);

  const EffectiveCapabilitiesDto.empty() : _values = const {};

  final Map<String, Object?> _values;

  bool boolean(String key) {
    final value = _values[key];
    return value == true || value == 1 || value == 'true' || value == '1';
  }
}
