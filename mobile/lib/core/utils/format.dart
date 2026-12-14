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
/// Arabic-Indic and quantities are Western.** A paper shows ١٤/١٢/٢٠٢٦ with Western amounts beside
/// it, and the home screen's counts are Western. Material's Arabic localizations already format
/// dates this way; the one place that broke it was the date picker's day grid, which formats through
/// `formatDecimal` and came out Western under an Arabic-Indic header. Fixing that grid is the only
/// outstanding piece of this rule.
String formatDateTime(DateTime d, {bool isAr = false}) {
  String two(int n) => n.toString().padLeft(2, '0');
  if (!isAr) return '${two(d.day)}/${two(d.month)}/${d.year}, ${two(d.hour)}:${two(d.minute)}:${two(d.second)}';
  // Arabic-Egypt writes the day first, the hour on a twelve-hour clock, and its own digits.
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  String ar(String text) => text.split('').map((c) => '0123456789'.contains(c) ? arabicDigits[int.parse(c)] : c).join();
  final hour = d.hour % 12 == 0 ? 12 : d.hour % 12;
  // The date and the hour are numbers, and numbers read left to right even inside Arabic. Without the
  // isolate the slashes and the comma take the paragraph's direction and the date comes out scrambled.
  return '\u2066${ar('${d.day}/${d.month}/${d.year}، $hour:${two(d.minute)}:${two(d.second)} ${d.hour < 12 ? 'ص' : 'م'}')}\u2069';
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
