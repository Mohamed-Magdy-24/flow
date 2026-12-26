import 'package:flow_mobile/core/l10n/delegates.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

/// The app's rule: in Arabic, dates are Arabic-Indic and quantities are Western.
///
/// Material formats the date picker's day grid through [MaterialLocalizations.formatDecimal], and
/// for plain `ar` that comes back Western - a grid of 1..31 under a header reading ١٤ ديسمبر. The
/// app mounts Arabic as ar-EG, where the same call is Arabic-Indic. This test is what stops that
/// from being tidied away: it asserts the digits the picker actually draws, not the locale name.
void main() {
  testWidgets(
    'Arabic dates come out Arabic-Indic, so the picker grid matches its header',
    (tester) async {
      late BuildContext context;
      await tester.pumpWidget(
        MaterialApp(
          locale: const Locale.fromSubtags(
            languageCode: 'ar',
            countryCode: 'EG',
          ),
          supportedLocales: const <Locale>[Locale('ar'), Locale('en')],
          localeListResolutionCallback: (locales, supported) =>
              locales != null && locales.isNotEmpty
              ? locales.first
              : const Locale('en'),
          localizationsDelegates: appLocalizationsDelegates,
          home: Builder(
            builder: (c) {
              context = c;
              return const SizedBox.shrink();
            },
          ),
        ),
      );
      await tester.pumpAndSettle();
      final localizations = Localizations.of<MaterialLocalizations>(
        context,
        MaterialLocalizations,
      );
      expect(
        localizations,
        isNotNull,
        reason: 'Arabic Material localizations are not in the tree',
      );
      expect(
        localizations!.formatDecimal(14),
        '١٤',
        reason:
            'the date picker draws each day through formatDecimal; Western digits here are the '
            'grid disagreeing with its own Arabic-Indic header',
      );
      expect(
        localizations.formatMediumDate(DateTime(2026, 12, 14)),
        contains('١٤'),
        reason: 'the picker header must use the same digits as its grid',
      );
    },
  );
}
