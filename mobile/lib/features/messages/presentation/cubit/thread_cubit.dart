import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/features/messages/domain/entities/message_dtos.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/features/messages/domain/repositories/messaging_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// The messages of one conversation plus who "me" is, so bubbles know their side.
class ThreadData {
  const ThreadData(this.messages, this.myId);
  final List<MessageDto> messages;
  final String? myId;
}

class ThreadState {
  const ThreadState({
    this.data = const ResourceLoading(),
    this.sending = false,
    this.failure,
  });
  final ResourceState<ThreadData> data;
  final bool sending;

  /// Why the last send failed, shown under the list.
  final Failure? failure;
}

class ThreadCubit extends Cubit<ThreadState> {
  ThreadCubit(this._messages, this._profile, this.id)
    : super(const ThreadState()) {
    _load();
  }
  final MessagingRepository _messages;
  final ProfileRepository _profile;
  final String id;
  String? _me;

  Future<void> _load() async {
    try {
      try {
        _me = (await _profile.me())['id'] as String?;
      } catch (e, st) {
        FlowErrorLog.swallowed('thread', e, st);
      }
      final items = await _messages.messages(id);
      try {
        await _messages.markRead(id);
      } catch (e, st) {
        FlowErrorLog.swallowed('thread', e, st);
      }
      if (!isClosed) {
        emit(ThreadState(data: ResourceLoaded(ThreadData(items, _me))));
      }
    } catch (e) {
      if (!isClosed) emit(ThreadState(data: ResourceFailed(Failure.from(e))));
    }
  }

  /// Sends [text]. Returns true when it went through so the screen can clear the composer.
  Future<bool> send(String text) async {
    final body = text.trim();
    if (body.isEmpty || state.sending) return false;
    emit(ThreadState(data: state.data, sending: true));
    try {
      await _messages.send(id, body);
      await _load();
      if (!isClosed) emit(ThreadState(data: state.data));
      return true;
    } catch (e) {
      if (!isClosed) {
        emit(ThreadState(data: state.data, failure: Failure.from(e)));
      }
      return false;
    }
  }
}
