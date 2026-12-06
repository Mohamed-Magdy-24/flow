/// Wire format of a calendar day (yyyy-mm-dd).
String isoDate(DateTime d) => '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

/// File size the way people read it.
String fileSize(int b) => b < 1024 ? '$b B' : b < 1024 * 1024 ? '${(b / 1024).toStringAsFixed(1)} KB' : '${(b / (1024 * 1024)).toStringAsFixed(1)} MB';

/// Local date and time as yyyy-mm-dd hh:mm. An unreadable value gives [fallback], or the text itself when no fallback is set.
String formatTimestamp(String? iso, {String? fallback}) {
  final d = DateTime.tryParse(iso ?? '')?.toLocal();
  if (d == null) return fallback ?? iso ?? '';
  return formatDateTime(d);
}

String formatDateTime(DateTime d) {
  String two(int n) => n.toString().padLeft(2, '0');
  return '${d.year}-${two(d.month)}-${two(d.day)} ${two(d.hour)}:${two(d.minute)}';
}
