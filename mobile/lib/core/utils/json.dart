/// A decoded server object. Repositories hand these to cubits; widgets only read the fields they draw.
typedef JsonMap = Map<String, dynamic>;

extension JsonMapReads on JsonMap {
  /// The list under [key] as maps, empty when the server left it out.
  List<JsonMap> list(String key) =>
      ((this[key] as List<dynamic>?) ?? const []).cast<JsonMap>();
}
