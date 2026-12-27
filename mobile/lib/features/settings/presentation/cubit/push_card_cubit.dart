import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/push/push_service.dart';

/// Whether a test push is in flight; the card disables its test
/// button while it is. The push status itself stays on the service.
class PushCardState {
  const PushCardState({this.testing = false});

  final bool testing;
}

/// The push card's own actions: refresh the explained status when the
/// card appears (registers nothing), and send a test push on request.
class PushCardCubit extends Cubit<PushCardState> {
  PushCardCubit(this._push, this._notice) : super(const PushCardState()) {
    // Deferred past the frame that creates the card, as the refresh
    // notifies the service's listeners.
    scheduleMicrotask(() {
      if (!isClosed) _push.refresh();
    });
  }

  final PushService _push;
  final NoticeCubit _notice;

  Future<void> test() async {
    if (state.testing || isClosed) return;
    emit(const PushCardState(testing: true));
    try {
      await _push.sendTest();
      _notice.show('push.testSent');
    } catch (e) {
      _notice.fail(e);
    } finally {
      if (!isClosed) emit(const PushCardState());
    }
  }
}
