/// The document-filter vocabulary as one typed value: dates, amounts,
/// creator, handler and factory, keyed exactly as the API names them.
/// The same set a saved filter stores and the list request carries, so
/// it travels whole instead of as a raw map through every layer.
final class DocumentFilterParams {
  const DocumentFilterParams([this._values = const {}]);

  const DocumentFilterParams.empty() : _values = const {};

  final Map<String, String> _values;

  Iterable<MapEntry<String, String>> get entries => _values.entries;

  Iterable<String> get values => _values.values;

  bool get isEmpty => _values.isEmpty;

  String valueOf(String key) => _values[key] ?? '';

  bool get hasSetValues => _values.values.any((value) => value.isNotEmpty);

  /// Only the known keys, only when set: the set the list request and
  /// a saved filter both carry.
  DocumentFilterParams onlyKnown(List<String> keys) => DocumentFilterParams({
    for (final entry in _values.entries)
      if (keys.contains(entry.key) && entry.value.isNotEmpty)
        entry.key: entry.value,
  });

  /// This set with [extra] laid over it, set values only.
  DocumentFilterParams mergedWith(DocumentFilterParams extra) =>
      DocumentFilterParams({
        for (final entry in _values.entries)
          if (entry.value.isNotEmpty) entry.key: entry.value,
        for (final entry in extra.entries)
          if (entry.value.isNotEmpty) entry.key: entry.value,
      });

  /// The wire shape, for the saved-filter endpoints.
  Map<String, String> toJson() => Map.of(_values);

  @override
  bool operator ==(Object other) =>
      other is DocumentFilterParams &&
      other._values.length == _values.length &&
      _values.entries.every((entry) => other._values[entry.key] == entry.value);

  @override
  int get hashCode => Object.hashAllUnordered(
    _values.entries.map((entry) => Object.hash(entry.key, entry.value)),
  );

  @override
  String toString() => 'DocumentFilterParams($_values)';
}
