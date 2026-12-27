/// Signature pictures for one document, fetched at most once per
/// stage and revision.
///
/// The timeline rebuilds on every live refresh; without this cache
/// each rebuild re-downloaded every signature. The future itself is
/// cached, so concurrent readers share one request, and a failed or
/// empty answer is evicted so a later rebuild may retry instead of
/// pinning the failure for the life of the page.
class SignatureImageCache {
  SignatureImageCache(this._load, {this.capacity = 64});

  final Future<List<int>?> Function(int stepNo, int revision) _load;

  /// Oldest entries are dropped past this many stage pictures.
  final int capacity;

  final _futures = <String, Future<List<int>?>>{};

  static String keyFor(int stepNo, int revision) => '$stepNo/$revision';

  int get size => _futures.length;

  Future<List<int>?> bytes(int stepNo, int revision) {
    final key = keyFor(stepNo, revision);
    final cached = _futures.remove(key);
    if (cached != null) {
      // Re-insert so eviction drops the least recently read picture.
      _futures[key] = cached;
      return cached;
    }
    final future = _load(stepNo, revision).then(
      (bytes) {
        if (bytes == null || bytes.isEmpty) _futures.remove(key);
        return bytes;
      },
      onError: (Object error) {
        _futures.remove(key);
        return null;
      },
    );
    _futures[key] = future;
    while (_futures.length > capacity) {
      _futures.remove(_futures.keys.first);
    }
    return future;
  }

  void clear() => _futures.clear();
}
