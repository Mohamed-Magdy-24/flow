import 'dart:math';

/// A fresh idempotency key for one intended creation. The server scopes it
/// to the account and binds it to the exact request body, so retrying with
/// the same key and body replays the first answer instead of creating a
/// duplicate paper; a changed body needs a fresh key.
String newIdempotencyKey() {
  final random = Random.secure();
  final bytes = List<int>.generate(16, (_) => random.nextInt(256));
  // UUID version 4 shape, the same form the web client sends.
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  final hex = bytes.map((b) => b.toRadixString(16).padLeft(2, '0')).join();
  return '${hex.substring(0, 8)}-${hex.substring(8, 12)}-${hex.substring(12, 16)}-${hex.substring(16, 20)}-${hex.substring(20)}';
}
