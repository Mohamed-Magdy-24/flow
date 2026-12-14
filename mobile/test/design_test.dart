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
    final paper = paletteFor('light', 'steel');
    expect(paper.bg.toARGB32(), 0xFFF7F7F4);
    expect(paper.rule.toARGB32(), 0xFFD9D9D2);
    expect(paper.inverseBg.toARGB32(), 0xFF11151A);
    expect(paper.accent.toARGB32(), 0xFF0F514B);

    final night = paletteFor('dark', 'steel');
    expect(night.isDark, isTrue);
    expect(night.bg.toARGB32(), 0xFF0B0E10);
    expect(night.text.toARGB32(), 0xFFE9ECEE);
    expect(night.accent.toARGB32(), 0xFF6BBAB2);

    final cream = paletteFor('reference', 'clay');
    expect(cream.bg.toARGB32(), 0xFFF4ECE2);
    // The cream palette keeps its own ink: an accent does not repaint it.
    expect(cream.accent.toARGB32(), 0xFF0E4A50);

    // An accent moves only the accent roles.
    final cobalt = paletteFor('light', 'cobalt');
    expect(cobalt.accent.toARGB32(), 0xFF1F4AAB);
    expect(cobalt.bg.toARGB32(), paper.bg.toARGB32());
  });

  test('sizes and motion are the same on every appearance', () {
    expect(Tk.rLg, 11.0);
    expect(Tk.rMd, 7.0);
    expect(Tk.dSlow.inMilliseconds, 420);
    expect(Tk.dBase.inMilliseconds, 240);
  });
}
