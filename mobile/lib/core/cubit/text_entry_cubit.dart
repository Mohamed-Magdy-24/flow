import 'package:flutter_bloc/flutter_bloc.dart';

/// One text entry a dialog or sheet gathers before it resolves: the
/// note on a rejection, the reason on a decision. The cubit holds the
/// text so the dialog itself stays stateless; the field reports every
/// change and the confirm action reads the final value.
class TextEntryCubit extends Cubit<String> {
  TextEntryCubit([super.initial = '']);

  void changed(String value) {
    if (!isClosed) emit(value);
  }

  String get trimmed => state.trim();
}
