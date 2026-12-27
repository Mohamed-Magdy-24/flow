import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/flow_accent.dart';
import 'package:flow_mobile/core/theme/flow_palette.dart';
import 'package:flow_mobile/core/theme/palette_bases.dart';

/// The appearance the account wears, as the server stores it. Unknown
/// values fall back to the default rather than throwing: a client older
/// than the server must still open.
enum FlowAppearance {
  light('light', Brightness.light),
  dark('dark', Brightness.dark),
  reference('reference', Brightness.light);

  const FlowAppearance(this.wire, this.brightness);

  final String wire;
  final Brightness brightness;

  static FlowAppearance fromWire(String? wire) => values.firstWhere(
    (appearance) => appearance.wire == wire,
    orElse: () => FlowAppearance.light,
  );

  FlowPalette get base => switch (this) {
    FlowAppearance.light => paperPaletteBase,
    FlowAppearance.dark => nightPaletteBase,
    FlowAppearance.reference => creamPaletteBase,
  };
}

/// The accent family the account picked.
enum FlowAccentChoice {
  steel('steel'),
  cobalt('cobalt'),
  clay('clay');

  const FlowAccentChoice(this.wire);

  final String wire;

  static FlowAccentChoice fromWire(String? wire) => values.firstWhere(
    (choice) => choice.wire == wire,
    orElse: () => FlowAccentChoice.steel,
  );

  FlowAccent accentFor(FlowAppearance appearance) {
    final dark = appearance == FlowAppearance.dark;
    return switch (this) {
      FlowAccentChoice.steel => dark ? FlowAccent.steelDark : FlowAccent.steel,
      FlowAccentChoice.cobalt =>
        dark ? FlowAccent.cobaltDark : FlowAccent.cobalt,
      FlowAccentChoice.clay => dark ? FlowAccent.clayDark : FlowAccent.clay,
    };
  }
}

/// The palette for an appearance and accent pair.
FlowPalette paletteForAppearance(
  FlowAppearance appearance,
  FlowAccentChoice accent,
) => appearance == FlowAppearance.reference
    ? appearance.base
    : appearance.base.withAccent(accent.accentFor(appearance));
