import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/theme/tokens.dart';

/// The appearance this account wears: the theme and the accent, as the account stored them. The web
/// reads the same two fields from the same endpoint, so a person who picks one on a laptop finds it on
/// the phone.
class ThemeCubit extends Cubit<FlowPalette> {
  ThemeCubit() : super(paletteFor('light', 'steel'));

  String _theme = 'light';
  String _accent = 'steel';

  /// Apply what the account says. Unknown values fall back to the default rather than throwing: a
  /// client older than the server must still open.
  void apply(String? theme, String? accent) {
    _theme = theme == 'dark' || theme == 'reference' ? theme! : 'light';
    _accent = accent == 'cobalt' || accent == 'clay' ? accent! : 'steel';
    final next = paletteFor(_theme, _accent);
    Palette.apply(next);
    emit(next);
  }

  String get theme => _theme;
  String get accent => _accent;
}
