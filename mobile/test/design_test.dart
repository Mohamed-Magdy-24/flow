import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('status tones match the web StatusBadge', () {
    expect(statusTone('DRAFT'), Tone.neutral);
    expect(statusTone('IN_REVIEW'), Tone.info);
    expect(statusTone('AT_PURCHASING'), Tone.info);
    expect(statusTone('RETURNED'), Tone.warning);
    expect(statusTone('RETURNED_TO_ADMIN'), Tone.warning);
    expect(statusTone('APPROVED'), Tone.success);
    expect(statusTone('PAID'), Tone.success);
    expect(statusTone('CANCELLED'), Tone.danger);
  });

  test('the three appearances carry the web tokens', () {
    final paper = paletteForAppearance(
      FlowAppearance.light,
      FlowAccentChoice.steel,
    );
    expect(paper.bg.toARGB32(), 0xFFF7F7F4);
    expect(paper.rule.toARGB32(), 0xFFD9D9D2);
    expect(paper.inverseBg.toARGB32(), 0xFF11151A);
    expect(paper.accent.toARGB32(), 0xFF0F514B);

    final night = paletteForAppearance(
      FlowAppearance.dark,
      FlowAccentChoice.steel,
    );
    expect(night.isDark, isTrue);
    expect(night.bg.toARGB32(), 0xFF0B0E10);
    expect(night.text.toARGB32(), 0xFFE9ECEE);
    expect(night.accent.toARGB32(), 0xFF6BBAB2);
    // The widened nightshift ladder, value for value with the web themes.css: no two
    // neighbouring surfaces share a colour, and the text roles lifted with them.
    expect(night.surfaceMuted.toARGB32(), 0xFF131A1F);
    expect(night.sidebarBg.toARGB32(), 0xFF1B2226);
    expect(night.surface.toARGB32(), 0xFF252F35);
    expect(night.surfaceHover.toARGB32(), 0xFF2C383E);
    expect(night.surfaceRaised.toARGB32(), 0xFF313D45);
    expect(night.ruleSoft.toARGB32(), 0xFF36444C);
    expect(night.rule.toARGB32(), 0xFF3F4F58);
    expect(night.borderStrong.toARGB32(), 0xFF4D616D);
    expect(night.muted.toARGB32(), 0xFFB3BCC3);
    expect(night.subtle.toARGB32(), 0xFF9EA9B1);
    expect(night.sidebarBg.toARGB32(), isNot(night.surfaceMuted.toARGB32()));

    final cream = paletteForAppearance(
      FlowAppearance.reference,
      FlowAccentChoice.clay,
    );
    expect(cream.bg.toARGB32(), 0xFFF4ECE2);
    // The cream palette keeps its own ink: an accent does not repaint it.
    expect(cream.accent.toARGB32(), 0xFF0E4A50);

    // An accent moves only the accent roles.
    final cobalt = paletteForAppearance(
      FlowAppearance.light,
      FlowAccentChoice.cobalt,
    );
    expect(cobalt.accent.toARGB32(), 0xFF1F4AAB);
    expect(cobalt.bg.toARGB32(), paper.bg.toARGB32());
  });

  test('sizes and motion are the same on every appearance', () {
    expect(Tk.rLg, 11.0);
    expect(Tk.rMd, 7.0);
    expect(Tk.dSlow.inMilliseconds, 420);
    expect(Tk.dBase.inMilliseconds, 240);
    expect(Tk.dShimmer.inMilliseconds, 1600);
  });

  testWidgets('the responsive frame steps phone, foldable, tablet', (
    tester,
  ) async {
    Future<
      ({bool compact, bool medium, bool expanded, double pad, double drawer})
    >
    probe(double width) async {
      tester.view.physicalSize = Size(width, 800);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      late ({
        bool compact,
        bool medium,
        bool expanded,
        double pad,
        double drawer,
      })
      seen;
      await tester.pumpWidget(
        MediaQuery(
          data: MediaQueryData(size: Size(width, 800)),
          child: Builder(
            builder: (context) {
              seen = (
                compact: FlowResponsive.of(context).isCompact,
                medium: FlowResponsive.of(context).isMedium,
                expanded: FlowResponsive.of(context).isExpanded,
                pad: FlowResponsive.of(context).pagePad,
                drawer: FlowResponsive.of(context).drawerWidth,
              );
              return const SizedBox.shrink();
            },
          ),
        ),
      );
      return seen;
    }

    final phone = await probe(320);
    expect(phone.compact, isTrue);
    expect(phone.pad, Tk.s4);
    expect(
      phone.drawer,
      closeTo(320 * 0.84, 0.01),
    ); // never the whole of a small phone

    final foldable = await probe(700);
    expect(foldable.medium, isTrue);
    expect(foldable.pad, Tk.s6);
    expect(foldable.drawer, Tk.drawerWidth);

    final tablet = await probe(1280);
    expect(tablet.expanded, isTrue);
    expect(tablet.pad, Tk.s8);
  });

  testWidgets('expanded content centres at the readable measure', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(1280, 800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      const MediaQuery(
        data: MediaQueryData(size: Size(1280, 800)),
        child: Directionality(
          textDirection: TextDirection.ltr,
          child: FlowContent(
            child: SizedBox(width: double.infinity, height: 10),
          ),
        ),
      ),
    );
    expect(tester.getSize(find.byType(SizedBox).last).width, Tk.contentMax);
  });
}
