/// Wire format of a calendar day (yyyy-mm-dd).
String isoDate(DateTime d) => '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

/// File size the way people read it.
String fileSize(int b) => b < 1024 ? '$b B' : b < 1024 * 1024 ? '${(b / 1024).toStringAsFixed(1)} KB' : '${(b / (1024 * 1024)).toStringAsFixed(1)} MB';

/// Local date and time the way the web writes one: `14/12/2026, 04:35:12` in English and
/// `١٤/١٢/٢٠٢٦، ٤:٣٥:١٢ م` in Arabic, which is what `toLocaleString('en-GB' | 'ar-EG')` gives on the
/// web. One format on both surfaces, so a person comparing them never reads a difference as an error.
/// An unreadable value gives [fallback], or the text itself when no fallback is set.
String formatTimestamp(String? iso, {String? fallback, bool isAr = false}) {
  final d = DateTime.tryParse(iso ?? '')?.toLocal();
  if (d == null) return fallback ?? iso ?? '';
  return formatDateTime(d, isAr: isAr);
}

/// The rule for the whole app, so no new date field has to re-decide it: **in Arabic, dates are
/// Arabic-Indic and day first; in English they are en-GB medium; quantities stay Western in both.**
/// A paper shows ١٤/١٢/٢٠٢٦ with Western amounts beside it.
///
/// Neither function puts a direction mark in the string. Direction belongs to the widget that draws
/// it - a date is a number and its container says so - because a string that carries invisible
/// characters is a string that compares unequal to itself in a test, breaks a search, and cannot be
/// pasted into anything.
const _months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const _arabicDigits = '٠١٢٣٤٥٦٧٨٩';

String _arDigits(String text) => text.split('').map((c) => '0123456789'.contains(c) ? _arabicDigits[int.parse(c)] : c).join();

/// A calendar day: `14 Dec 2026` in English, `١٤/١٢/٢٠٢٦` in Arabic.
String formatDate(DateTime d, {bool isAr = false}) =>
    isAr ? _arDigits('${d.day}/${d.month}/${d.year}') : '${d.day} ${_months[d.month - 1]} ${d.year}';

/// A calendar day and a clock time: `14 Dec 2026, 04:35:12` and `١٤/١٢/٢٠٢٦، ٤:٣٥:١٢ م`.
String formatDateTime(DateTime d, {bool isAr = false}) {
  String two(int n) => n.toString().padLeft(2, '0');
  if (!isAr) return '${formatDate(d)}, ${two(d.hour)}:${two(d.minute)}:${two(d.second)}';
  // Arabic-Egypt writes the hour on a twelve-hour clock, and its own digits.
  final hour = d.hour % 12 == 0 ? 12 : d.hour % 12;
  return _arDigits('${d.day}/${d.month}/${d.year}، $hour:${two(d.minute)}:${two(d.second)} ${d.hour < 12 ? 'ص' : 'م'}');
}

/// Money as a person reads it: thousands grouped, two decimals, the currency beside it. The digits
/// stay Western in both languages - the app's rule - so a budget reads 2,082,800.00 EGP rather than
/// eight digits in a row. The web groups the same figures through Intl, and a phone that did not
/// would be disagreeing about the number itself.
String formatMoney(Object? value, String currency) {
  final n = value is num ? value : num.tryParse('${value ?? ''}');
  if (n == null) return '—';
  final abs = n.abs();
  final whole = abs.truncate().toString();
  final cents = ((abs - abs.truncate()) * 100).round();
  final grouped = StringBuffer();
  for (var i = 0; i < whole.length; i++) {
    if (i > 0 && (whole.length - i) % 3 == 0) grouped.write(',');
    grouped.write(whole[i]);
  }
  final text = '$grouped.${cents.toString().padLeft(2, '0')}';
  final code = currency.trim();
  return '${n < 0 ? '-' : ''}$text${code.isEmpty ? '' : ' $code'}';
}
