/// Numbers as typed on an Arabic keyboard.
///
/// The app prints Latin digits in both languages, but a person filling a form
/// in Arabic may type Arabic-Indic digits (١٢٣), Eastern Arabic digits (۱۲۳),
/// the Arabic decimal separator (٫) and thousands separator (٬). Those are the
/// same number, so they are read as one instead of refused as invalid text
/// the server then rejects with a generic error.
String normalizeNumerals(String text) {
  final out = StringBuffer();
  for (final rune in text.runes) {
    if (rune >= 0x0660 && rune <= 0x0669) {
      out.writeCharCode(0x30 + rune - 0x0660); // ٠-٩
    } else if (rune >= 0x06f0 && rune <= 0x06f9) {
      out.writeCharCode(0x30 + rune - 0x06f0); // ۰-۹
    } else if (rune == 0x066b) {
      out.write('.'); // ٫ decimal separator
    } else if (rune == 0x066c) {
      // ٬ thousands separator: grouping only, carries no value.
    } else {
      out.writeCharCode(rune);
    }
  }
  return out.toString();
}

/// Parses a number field's text in either digit system, or null when the
/// text is not a number in any of them.
num? parseLocalizedNumber(String text) =>
    num.tryParse(normalizeNumerals(text.trim()));
