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

  test('tokens equal the web design tokens', () {
    expect(Tk.bg.toARGB32(), 0xFFF5F5F6);
    expect(Tk.border.toARGB32(), 0xFFE4E4E7);
    expect(Tk.inverseBg.toARGB32(), 0xFF0F0F11);
    expect(Tk.rLg, 20.0); // 1.25rem
    expect(Tk.rMd, 12.0); // 0.75rem
    expect(Tk.dSlow.inMilliseconds, 320);
    expect(Tk.dBase.inMilliseconds, 200);
  });
}
