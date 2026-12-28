/// The typed text of a form, by field key.
final class FieldValues {
  const FieldValues([this._byKey = const {}]);

  const FieldValues.empty() : _byKey = const {};

  final Map<String, String> _byKey;

  String? operator [](String key) => _byKey[key];

  Iterable<MapEntry<String, String>> get entries => _byKey.entries;

  Iterable<String> get values => _byKey.values;

  bool get isEmpty => _byKey.isEmpty;

  Map<String, String> toJson() => Map.of(_byKey);

  @override
  bool operator ==(Object other) =>
      other is FieldValues &&
      other._byKey.length == _byKey.length &&
      _byKey.entries.every((e) => other._byKey[e.key] == e.value);

  @override
  int get hashCode => Object.hashAllUnordered(
    _byKey.entries.map((e) => Object.hash(e.key, e.value)),
  );
}

/// The refusal under each field, by field key, in shown order.
final class FieldErrors {
  const FieldErrors([this._byKey = const {}]);

  const FieldErrors.empty() : _byKey = const {};

  final Map<String, String> _byKey;

  String? operator [](String key) => _byKey[key];

  Iterable<MapEntry<String, String>> get entries => _byKey.entries;

  bool get isEmpty => _byKey.isEmpty;

  String? get firstField => _byKey.isEmpty ? null : _byKey.keys.first;

  FieldErrors without(String key) => FieldErrors({..._byKey}..remove(key));

  @override
  bool operator ==(Object other) =>
      other is FieldErrors &&
      other._byKey.length == _byKey.length &&
      _byKey.entries.every((e) => other._byKey[e.key] == e.value);

  @override
  int get hashCode => Object.hashAllUnordered(
    _byKey.entries.map((e) => Object.hash(e.key, e.value)),
  );
}
