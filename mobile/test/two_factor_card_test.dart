import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/two_factor_card.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/two_factor_qr.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'support/harness.dart';
import 'two_factor_fake_server.dart';

Widget _app(ApiClient api, Strings s) => flowTestApp(
  api,
  s,
  const Scaffold(
    body: SingleChildScrollView(child: TwoFactorCard(strings: Strings('en'))),
  ),
);

void main() {
  testWidgets('two-factor: off, then the password starts an enrollment', (
    tester,
  ) async {
    const s = Strings('en');
    final (api, calls) = await twoFactorClient();
    await tester.pumpWidget(_app(api, s));
    await tester.pumpAndSettle();
    expect(find.text(s('account.twoFactorOff')), findsOneWidget);
    await tester.tap(find.text(s('account.twoFactorEnable')));
    await tester.pumpAndSettle();
    final enable = find.widgetWithText(FilledButton, s('account.twoFactorEnable'));
    expect(
      tester.widget<FilledButton>(enable).onPressed,
      isNull,
      reason: 'the password is proved before anything is issued',
    );
    expect(calls, contains('GET /me/totp'));
    expect(
      calls.any((c) => c.startsWith('POST /me/totp/enroll')),
      isFalse,
    );
  });

  testWidgets('two-factor: enroll shows the QR and the secret to type', (
    tester,
  ) async {
    const s = Strings('en');
    final (api, calls) = await twoFactorClient();
    await tester.pumpWidget(_app(api, s));
    await tester.pumpAndSettle();
    await tester.tap(find.text(s('account.twoFactorEnable')));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).first, 'pw-1');
    await tester.pumpAndSettle();
    await tester.tap(
      find.widgetWithText(FilledButton, s('account.twoFactorEnable')),
    );
    await tester.pumpAndSettle();
    expect(calls, contains('POST /me/totp/enroll'));
    expect(
      calls.any((c) => c.startsWith('BODY') && c.contains('"password":"pw-1"')),
      isTrue,
    );
    expect(find.byType(TwoFactorQr), findsOneWidget);
    expect(find.textContaining(twoFactorSecret), findsOneWidget);
    final confirm = find.widgetWithText(
      FilledButton,
      s('account.twoFactorConfirm'),
    );
    expect(
      tester.widget<FilledButton>(confirm).onPressed,
      isNull,
      reason: 'a code shorter than six characters is not sent',
    );
    await tester.enterText(find.byType(TextField).last, '123456');
    await tester.pumpAndSettle();
    await tester.tap(confirm);
    await tester.pumpAndSettle();
    expect(calls, contains('POST /me/totp/confirm'));
    expect(find.textContaining('aaaa-bbbb'), findsOneWidget);
    expect(find.textContaining('cccc-dddd'), findsOneWidget);
  });

  testWidgets('two-factor: on shows the codes left, and off needs password and code', (
    tester,
  ) async {
    const s = Strings('en');
    final (api, calls) = await twoFactorClient(enabled: true);
    await tester.pumpWidget(_app(api, s));
    await tester.pumpAndSettle();
    expect(find.textContaining('7'), findsWidgets);
    await tester.tap(find.text(s('account.twoFactorDisable')));
    await tester.pumpAndSettle();
    final off = find.widgetWithText(FilledButton, s('account.twoFactorDisable'));
    expect(tester.widget<FilledButton>(off).onPressed, isNull);
    await tester.enterText(find.byType(TextField).first, 'pw-1');
    await tester.pumpAndSettle();
    expect(
      tester.widget<FilledButton>(off).onPressed,
      isNull,
      reason: 'a current code is demanded as well',
    );
    await tester.enterText(find.byType(TextField).last, '123456');
    await tester.pumpAndSettle();
    await tester.tap(off);
    await tester.pumpAndSettle();
    expect(calls, contains('POST /me/totp/disable'));
    expect(
      calls.any(
        (c) =>
            c.startsWith('BODY') &&
            c.contains('"password":"pw-1"') &&
            c.contains('"code":"123456"'),
      ),
      isTrue,
    );
  });

  testWidgets('two-factor: an installation without the route says so plainly', (
    tester,
  ) async {
    const s = Strings('en');
    final (api, _) = await twoFactorClient(reachable: false);
    await tester.pumpWidget(_app(api, s));
    await tester.pumpAndSettle();
    expect(find.text(s('account.twoFactorUnavailable')), findsOneWidget);
    expect(find.text(s('account.twoFactorEnable')), findsNothing);
    expect(find.text(s('account.twoFactorDisable')), findsNothing);
  });
}
