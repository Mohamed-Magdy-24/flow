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
    this.draft = '',
  });
  final ResourceState<ThreadData> data;
  final bool sending;

  /// The message being composed, cleared only once it is sent.
  final String draft;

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
        _me = (await _profile.me()).id;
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
        emit(
          ThreadState(
            data: ResourceLoaded(ThreadData(items, _me)),
            draft: state.draft,
          ),
        );
      }
    } catch (e) {
      if (!isClosed) {
        emit(
          ThreadState(
            data: ResourceFailed(Failure.from(e)),
            draft: state.draft,
          ),
        );
      }
    }
  }

  void draftChanged(String value) {
    if (isClosed) return;
    emit(
      ThreadState(
        data: state.data,
        sending: state.sending,
        failure: state.failure,
        draft: value,
      ),
    );
  }

  /// Sends the composed draft and clears it once it went through; a
  /// failed send keeps the text so it can be retried as written.
  Future<bool> send() async {
    final body = state.draft.trim();
    if (body.isEmpty || state.sending) return false;
    emit(ThreadState(data: state.data, sending: true, draft: state.draft));
    try {
      await _messages.send(id, body);
      if (!isClosed) emit(ThreadState(data: state.data));
      await _load();
      return true;
    } catch (e) {
      if (!isClosed) {
        emit(
          ThreadState(
            data: state.data,
            failure: Failure.from(e),
            draft: state.draft,
          ),
        );
      }
      return false;
    }
  }
}
