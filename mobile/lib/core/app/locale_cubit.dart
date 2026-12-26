import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/l10n/strings.dart';

/// The language of the app. Its state is the string table, so a widget that watches it rebuilds in the other language.
class LocaleCubit extends Cubit<Strings> {
  LocaleCubit(String deviceLanguage)
    : super(Strings(deviceLanguage == 'ar' ? 'ar' : 'en'));

  void toggle() => emit(Strings(state.isAr ? 'en' : 'ar'));
}
