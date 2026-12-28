import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/features/documents/domain/repositories/paper_chat_repository.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_live_refresh.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_reload_queue.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_dto.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/paper_chat_mention_actions.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/paper_chat_state.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';

export 'package:flow_mobile/features/documents/presentation/cubit/paper_chat_state.dart';

/// The chat on one paper: messages oldest first, a composer, and
/// @mentions that notify through the server. Polls every ten seconds
/// like the web panel, foreground only and never overlapping itself
/// (a tick during a read coalesces into it; an explicit re-read
/// queues once behind it, so a send is never hidden by a poll that
/// started before it). A failed poll keeps what is on screen, and a
/// failed send keeps the draft and its mentions so it can be retried
/// as written.
class PaperChatCubit extends Cubit<PaperChatState>
    with PaperChatMentionActions {
  PaperChatCubit(
    this._repository,
    this._profile,
    this._notice, {
    required this.documentId,
    this.pollInterval = const Duration(seconds: 10),
    bool Function()? isForeground,
  }) : _isForeground = isForeground ?? DocumentLiveRefresh.appInForeground,
       super(const PaperChatState()) {
    _load();
    _poll = Timer.periodic(pollInterval, (_) {
      if (_isForeground()) _queue.reload(silent: true, read: _read);
    });
  }

  final PaperChatRepository _repository;
  final ProfileRepository _profile;
  final NoticeCubit _notice;
  final String documentId;
  final Duration pollInterval;
  final bool Function() _isForeground;
  late final _queue = DocumentReloadQueue(isClosed: () => isClosed);
  Timer? _poll;

  Future<void> _load() async {
    try {
      final me = await _profile.me();
      if (!isClosed) emit(state.copyWith(myId: me.id));
    } catch (e, st) {
      FlowErrorLog.swallowed('paper-chat', e, st);
    }
    try {
      final people = await _repository.directory();
      if (!isClosed) emit(state.copyWith(people: people));
    } catch (e, st) {
      FlowErrorLog.swallowed('paper-chat', e, st);
    }
    await refresh();
  }

  /// One explicit re-read of the messages (retry, after a send). The
  /// draft, its mentions and a list already on screen survive a
  /// failed re-read.
  Future<void> refresh() => _queue.reload(silent: false, read: _read);

  Future<void> _read(bool silent, int generation) async {
    try {
      final items = await _repository.messages(documentId);
      if (_queue.isCurrent(generation)) {
        emit(state.copyWith(data: ResourceLoaded(items)));
      }
    } catch (e, st) {
      if (!_queue.isCurrent(generation)) return;
      if (state.data is ResourceLoaded<List<ChatMessageDto>>) {
        FlowErrorLog.swallowed('paper-chat', e, st);
      } else {
        emit(state.copyWith(data: ResourceFailed(Failure.from(e))));
      }
    }
  }

  /// The draft as typed, with its cursor. A new search word starts
  /// the combobox back at its first row, as on the web; a cursor
  /// move alone keeps the row the keyboard had reached.
  void draftChanged(String value, [int? cursor]) {
    if (isClosed) return;
    final at = (cursor ?? value.length).clamp(0, value.length);
    if (value == state.draft && at == state.cursor) return;
    emit(
      state.copyWith(
        draft: value,
        cursor: at,
        mentionActiveIndex: value == state.draft ? state.mentionActiveIndex : 0,
      ),
    );
  }

  /// Sends the draft with its mentions; both clear only once the
  /// server took the message, then the list re-reads.
  Future<void> send() async {
    final body = state.draft.trim();
    if (body.isEmpty || state.sending || isClosed) return;
    emit(state.copyWith(sending: true));
    try {
      await _repository.post(
        documentId,
        body: body,
        mentionUserIds: [for (final m in state.mentions) m.id],
      );
      if (!isClosed) {
        emit(
          state.copyWith(
            draft: '',
            cursor: 0,
            mentions: const [],
            sending: false,
          ),
        );
      }
      await refresh();
    } catch (e) {
      _notice.fail(e);
      if (!isClosed) emit(state.copyWith(sending: false));
    }
  }

  @override
  Future<void> close() {
    _poll?.cancel();
    _queue.dispose();
    return super.close();
  }
}
