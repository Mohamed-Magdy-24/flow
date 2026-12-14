import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/auth/presentation/views/login_screen.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'support/fake_server.dart';
import 'support/harness.dart';

/// The Arabic sign-in screen, with the real theme the app ships. The layout test in screens_test
/// pumps it without a theme, so a break that only appears under the shipped theme would slip past
/// it; this one measures the fields themselves instead of only checking for an overflow.
void main() {
  for (final lang in ['en', 'ar']) {
    testWidgets('$lang: the sign-in fields stay the height of a field, not the height of the screen', (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(412, 915);
      addTearDown(tester.view.reset);
      final (api, _) = await fakeServerClient(privileged: true);
      await tester.pumpWidget(flowTestApp(api, Strings(lang), const LoginScreen(), themed: true));
      await tester.pumpAndSettle();
      final fields = find.byType(TextField);
      expect(fields, findsNWidgets(3)); // server address, email, password
      for (final element in fields.evaluate()) {
        final size = (element.renderObject! as RenderBox).size;
        // ignore: avoid_print
        print('FIELD ${size.width}x${size.height}');
        expect(size.height, lessThan(120), reason: 'a sign-in field grew to ${size.height}');
      }
      expect(find.text(lang == 'ar' ? 'تسجيل الدخول إلى Flow' : 'Sign in to Flow'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }
}
