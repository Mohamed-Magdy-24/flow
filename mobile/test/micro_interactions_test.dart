import 'package:flow_mobile/core/theme/micro_interactions.dart';
import 'package:flow_mobile/core/theme/tokens.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

Widget _host(Widget child) => MaterialApp(home: Scaffold(body: child));

void main() {
  group('micro-interactions (#33)', () {
    testWidgets('press feedback scales while held and taps through', (
      tester,
    ) async {
      var taps = 0;
      await tester.pumpWidget(
        _host(
          PressFeedback(
            haptic: false,
            onTap: () => taps++,
            child: const SizedBox(width: 80, height: 44, child: Text('Go')),
          ),
        ),
      );
      final gesture = await tester.startGesture(
        tester.getCenter(find.text('Go')),
      );
      await tester.pump(Tk.d1);
      final scale = tester.widget<AnimatedScale>(find.byType(AnimatedScale));
      expect(scale.scale, Tk.pressScale);
      await gesture.up();
      await tester.pump(Tk.d1);
      expect(taps, 1);
      expect(tester.widget<AnimatedScale>(find.byType(AnimatedScale)).scale, 1);
    });

    testWidgets('in-place confirmation announces its label', (tester) async {
      await tester.pumpWidget(
        _host(const InPlaceConfirmation(label: 'Mark all as read')),
      );
      await tester.pump(Tk.d3);
      expect(find.text('Mark all as read'), findsOneWidget);
      expect(
        tester.getSemantics(find.byType(InPlaceConfirmation)),
        matchesSemantics(label: 'Mark all as read', isLiveRegion: true),
      );
    });

    testWidgets('badge pop settles at full scale', (tester) async {
      await tester.pumpWidget(
        _host(const BadgePop(count: 3, child: SizedBox(width: 7, height: 7))),
      );
      await tester.pump(Tk.d3);
      final transform = tester.widget<Transform>(
        find.descendant(
          of: find.byType(BadgePop),
          matching: find.byType(Transform),
        ),
      );
      expect(transform.transform.getMaxScaleOnAxis(), closeTo(1, 0.001));
    });

    testWidgets('theme morph veils the old canvas, then clears', (
      tester,
    ) async {
      Widget veil(String key, Color color) => _host(
        ThemeMorphVeil(
          paletteKey: key,
          veilColor: color,
          child: const Text('paper'),
        ),
      );
      await tester.pumpWidget(veil('light', const Color(0xFFFFFFFF)));
      expect(
        find.descendant(
          of: find.byType(ThemeMorphVeil),
          matching: find.byType(ColoredBox),
        ),
        findsNothing,
      );
      await tester.pumpWidget(veil('dark', const Color(0xFF111111)));
      await tester.pump();
      expect(
        find.descendant(
          of: find.byType(ThemeMorphVeil),
          matching: find.byType(ColoredBox),
        ),
        findsOneWidget,
      );
      await tester.pump(Tk.d3 + const Duration(milliseconds: 50));
      expect(
        find.descendant(
          of: find.byType(ThemeMorphVeil),
          matching: find.byType(ColoredBox),
        ),
        findsNothing,
      );
      expect(find.text('paper'), findsOneWidget);
    });
  });
}
