import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/theme/tokens.dart';

/// The appearance this account wears: the theme and the accent, as the
/// account stored them. The web reads the same two fields from the same
/// endpoint, so a person who picks one on a laptop finds it on the phone.
class ThemeCubit extends Cubit<FlowPalette> {
  ThemeCubit()
    : super(paletteForAppearance(FlowAppearance.light, FlowAccentChoice.steel));

  FlowAppearance _appearance = FlowAppearance.light;
  FlowAccentChoice _accentChoice = FlowAccentChoice.steel;

  /// Apply what the account says. Unknown values fall back to the default
  /// rather than throwing: a client older than the server must still open.
  void apply(String? theme, String? accent) {
    _appearance = FlowAppearance.fromWire(theme);
    _accentChoice = FlowAccentChoice.fromWire(accent);
    final next = paletteForAppearance(_appearance, _accentChoice);
    Palette.apply(next);
    emit(next);
  }

  FlowAppearance get appearance => _appearance;
  FlowAccentChoice get accentChoice => _accentChoice;
  String get theme => _appearance.wire;
  String get accent => _accentChoice.wire;
}
