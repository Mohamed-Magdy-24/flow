// NOT RUN: Flutter is not installed where this change was written, so this test has not been executed.
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  for (final lang in ['en', 'ar']) {
    final s = Strings(lang);

    testWidgets(
      '$lang: password field starts hidden, the eye shows and hides the text, and keeps the value',
      (tester) async {
        final controller = TextEditingController(text: 'secret-123');
        addTearDown(controller.dispose);
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: FlowField(
                label: s('password'),
                controller: controller,
                obscure: true,
                showLabel: s('showPassword'),
                hideLabel: s('hidePassword'),
              ),
            ),
          ),
        );

        EditableText field() =>
            tester.widget<EditableText>(find.byType(EditableText));
        expect(field().obscureText, isTrue);
        expect(find.byTooltip(s('showPassword')), findsOneWidget);

        await tester.tap(find.byTooltip(s('showPassword')));
        await tester.pump();
        expect(field().obscureText, isFalse);
        expect(find.byTooltip(s('hidePassword')), findsOneWidget);
        expect(controller.text, 'secret-123');

        await tester.tap(find.byTooltip(s('hidePassword')));
        await tester.pump();
        expect(field().obscureText, isTrue);
        expect(find.byTooltip(s('showPassword')), findsOneWidget);
        expect(controller.text, 'secret-123');
      },
    );

    testWidgets('$lang: a plain field has no show or hide button', (
      tester,
    ) async {
      final controller = TextEditingController();
      addTearDown(controller.dispose);
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: FlowField(
              label: s('password'),
              controller: controller,
              showLabel: s('showPassword'),
              hideLabel: s('hidePassword'),
            ),
          ),
        ),
      );
      expect(find.byTooltip(s('showPassword')), findsNothing);
      expect(
        tester.widget<EditableText>(find.byType(EditableText)).obscureText,
        isFalse,
      );
    });
  }

  test('show and hide labels exist in both languages and differ', () {
    for (final lang in ['en', 'ar']) {
      final s = Strings(lang);
      expect(s('showPassword'), isNot('showPassword'));
      expect(s('hidePassword'), isNot('hidePassword'));
      expect(s('showPassword'), isNot(s('hidePassword')));
    }
    expect(enKeys.contains('showPassword'), isTrue);
    expect(arKeys.contains('showPassword'), isTrue);
    expect(enKeys.contains('hidePassword'), isTrue);
    expect(arKeys.contains('hidePassword'), isTrue);
  });
}
