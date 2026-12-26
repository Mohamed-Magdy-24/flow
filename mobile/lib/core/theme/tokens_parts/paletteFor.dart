part of '../tokens.dart';

FlowPalette paletteFor(String theme, String accent) {
  final base = switch (theme) {
    'dark' => _nightBase,
    'reference' => _creamBase,
    _ => _paperBase,
  };
  if (base.name == 'reference') return base;
  return base.withAccent(FlowAccent.of(accent, dark: base.isDark));
}

/// The colour roles. Read them; never assign them outside [apply].
