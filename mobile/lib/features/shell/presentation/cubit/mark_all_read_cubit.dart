import 'package:flutter_bloc/flutter_bloc.dart';

/// Marking everything read, as the button shows it: in flight, then
/// confirmed in place where the button was.
class MarkAllReadState {
  const MarkAllReadState({this.busy = false, this.confirmed = false});

  final bool busy;
  final bool confirmed;
}

/// Runs the mark-all action once; a second press while it runs or
/// after it confirmed does nothing.
class MarkAllReadCubit extends Cubit<MarkAllReadState> {
  MarkAllReadCubit(this._onMarkAll) : super(const MarkAllReadState());

  final Future<void> Function() _onMarkAll;

  Future<void> press() async {
    if (state.busy || state.confirmed) return;
    emit(const MarkAllReadState(busy: true));
    try {
      await _onMarkAll();
      if (!isClosed) {
        emit(const MarkAllReadState(busy: true, confirmed: true));
      }
    } finally {
      if (!isClosed) {
        emit(MarkAllReadState(confirmed: state.confirmed));
      }
    }
  }
}
