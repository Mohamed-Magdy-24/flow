// Localization facade. All user-visible text lives in the ARB files
// (`app_en.arb` / `app_ar.arb`) and reaches the app through the
// `flutter gen-l10n` output (`app_localizations*.dart`); screens never hold
// literals and keep calling this class exactly as they always have.
//
// Callers look strings up by their original keys (`kind.arrived`,
// `g.confirm.suspend`, the `DRAFT` status codes, `role.<code>`, ...), so
// [Strings.call] first translates a key into its camelCase ARB form (see
// [_arbKey]) and resolves it through `strings_lookup.g.dart`. Placeholder
// templates come back with their `{tokens}` intact; callers substitute
// values with `replaceAll`, unchanged from the pre-ARB implementation.
//
// Two things sit in front of the catalogue, both in
// `onboarding_guide_strings.dart`: the onboarding/guide keys (until the next
// ARB sync from the web folds them in) and the Locations rename, so every
// sentence the catalogue still phrases with Factory/Factories is read as
// Location/Locations on every screen.
import 'app_localizations.dart';
import 'app_localizations_ar.dart';
import 'app_localizations_en.dart';
import 'onboarding_guide_strings.dart';
import 'strings_lookup.g.dart';

class Strings {
  const Strings(this.code);

  final String code;

  bool get isAr => code == 'ar';

  AppLocalizations get _localizations =>
      isAr ? AppLocalizationsAr() : AppLocalizationsEn();

  String call(String key) {
    final own = onboardingGuideString(key, isAr: isAr);
    if (own != null) return own;
    final value = appStringLookup(_localizations, _arbKey(key));
    if (value == null) return key;
    return renameToLocations(value, isAr: isAr);
  }

  /// Wraps a name in Unicode isolates so it keeps its own direction inside Arabic text.
  static String iso(String text) => '\u2068$text\u2069';

  /// Numbers and codes always read left to right ("1 / 9", "12500.00 EGP") even inside Arabic text.
  static String ltr(String text) => '\u2066$text\u2069';
}

final _statusCode = RegExp(r'^[A-Z][A-Z0-9_]*$');
final _separators = RegExp(r'[._]');

/// Translates an original string key into its ARB (camelCase) form.
///
/// Document status codes are whole-key uppercase (`DRAFT`, `IN_REVIEW`) and
/// become `statusDraft`, `statusInReview`. Any other key is split on `.`/`_`;
/// all-uppercase segments are lowercased (`type.PR` -> `typePr`), then the
/// segments are joined camelCase (`g.confirm.suspend` -> `gConfirmSuspend`).
/// This mirrors the transform applied when the ARB files were generated
/// (see tool/arb_key_map.json).
String _arbKey(String key) {
  if (_statusCode.hasMatch(key)) {
    return 'status${key.split('_').map(_capitalized).join()}';
  }
  final parts = key.split(_separators);
  final out = StringBuffer();
  for (var i = 0; i < parts.length; i++) {
    var part = parts[i];
    if (part.isNotEmpty &&
        part == part.toUpperCase() &&
        part != part.toLowerCase()) {
      part = part.toLowerCase();
    }
    if (part.isEmpty) continue;
    out.write(
      i == 0
          ? part[0].toLowerCase() + part.substring(1)
          : part[0].toUpperCase() + part.substring(1),
    );
  }
  return out.toString();
}

String _capitalized(String segment) => segment.isEmpty
    ? segment
    : segment[0].toUpperCase() + segment.substring(1).toLowerCase();

/// Keys the two languages must share; checked by a unit test.
Set<String> get enKeys => appEnOriginalKeys;
Set<String> get arKeys => appArOriginalKeys;
