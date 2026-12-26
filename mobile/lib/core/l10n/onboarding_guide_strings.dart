// Onboarding + Guide strings, the mobile-only push strings, and the
// Locations rename.
//
// The ARB catalogue is synced from the web (tool/arb_from_web.py) and the
// generated lookup is rebuilt from it, so these keys live here — keyed by the
// same dotted names the web catalogue uses — until the next sync folds them
// into app_en.arb / app_ar.arb and this file can be deleted. [Strings.call]
// checks this table first, then the generated catalogue.
//
// The rename is the same story: every catalogue sentence that still says
// Factory/Factories (مصنع/مصانع) is read as Location/Locations (موقع/مواقع)
// at the one place all UI text passes through, so no screen can keep the old
// word. Internal keys, codes and routes (`factory_manager`, `/sites`) are
// not UI text and do not change.
part 'onboarding_guide_strings_parts/_enA.dart';
part 'onboarding_guide_strings_parts/_enB.dart';
part 'onboarding_guide_strings_parts/_arA.dart';
part 'onboarding_guide_strings_parts/_arB.dart';

/// The Locations rename, applied to a catalogue sentence.
String renameToLocations(String value, {required bool isAr}) {
  if (isAr) {
    return value
        .replaceAll('المصانع', 'المواقع')
        .replaceAll('مصانع', 'مواقع')
        .replaceAll('المصنع', 'الموقع')
        .replaceAll('مصنع', 'موقع');
  }
  return value
      .replaceAll('Factories', 'Locations')
      .replaceAll('factories', 'locations')
      .replaceAll('Factory', 'Location')
      .replaceAll('factory', 'location');
}

/// A string from the onboarding/guide table, or null when the key is not ours.
String? onboardingGuideString(String key, {required bool isAr}) =>
    (isAr ? _ar : _en)[key];

/// Keys of both tables, for the parity test.
Set<String> get onboardingGuideEnKeys => _en.keys.toSet();
Set<String> get onboardingGuideArKeys => _ar.keys.toSet();

const _en = <String, String>{..._enA, ..._enB};
const _ar = <String, String>{..._arA, ..._arB};
