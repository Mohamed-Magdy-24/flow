import 'package:flow_mobile/core/l10n/delegates.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/auth/presentation/views/login_screen.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'support/fake_server.dart';
import 'support/harness.dart';

/// The sign-in screen laid out the way the app mounts it: with the shipped theme and, crucially,
/// with the Arabic locale and its localization delegates. The shared harness does not set a locale,
/// so every other test in this suite lays out left to right and cannot see a right-to-left defect.
///
/// The screen is mounted with the app's own delegate list, not a second MaterialApp wrapped around
/// it: a nested app would let the Arabic case borrow English localizations from the outer scope and
/// measure a screen that has none, which is how this test once went green while the app was broken.
///
/// It also asserts the localizations are there before it measures anything, so a delegate that
/// quietly stops coming from `material_ui` fails here as a missing localizations, not as a tall
/// field - the tall field is the symptom, the missing delegate is the defect.
void main() {
  for (final lang in ['en', 'ar']) {
    testWidgets(
      '$lang: the sign-in fields stay the height of a field, not the height of the screen',
      (tester) async {
        tester.view.devicePixelRatio = 1;
        tester.view.physicalSize = const Size(412, 915);
        addTearDown(tester.view.reset);
        final (api, _) = await fakeServerClient(privileged: true);
        await tester.pumpWidget(
          flowTestApp(
            api,
            Strings(lang),
            const LoginScreen(),
            themed: true,
            locale: Locale(lang),
            delegates: appLocalizationsDelegates,
          ),
        );
        await tester.pumpAndSettle();
        final screen = tester.element(find.byType(LoginScreen));
        expect(
          Localizations.of<MaterialLocalizations>(
            screen,
            MaterialLocalizations,
          ),
          isNotNull,
          reason:
              '$lang: no MaterialLocalizations in the tree at the sign-in screen, so Material '
              'is speaking English or nothing at all on this screen',
        );
        final fields = find.byType(TextField);
        expect(fields, findsNWidgets(3));
        for (final element in fields.evaluate()) {
          final size = (element.renderObject! as RenderBox).size;
          expect(
            size.height,
            lessThan(120),
            reason: 'a sign-in field grew to ${size.height}',
          );
        }
        expect(tester.takeException(), isNull);
      },
    );
  }
}
