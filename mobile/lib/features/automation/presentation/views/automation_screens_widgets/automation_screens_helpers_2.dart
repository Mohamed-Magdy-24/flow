part of '../automation_screens.dart';

/// The payload as the engine stored it, so the reader sees the JSON rather than a description of it.
String _json(Object? value) {
  try {
    return jsonEncode(value);
  } catch (_) {
    return '$value';
  }
}
