import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';

/// One-shot requests that only answer with a message: announce to everyone, ask for a delegation.
class CollaborationCubit extends Cubit<void> {
  CollaborationCubit(this._repo, this._notice) : super(null);
  final CollaborationRepository _repo;
  final NoticeCubit _notice;

  Future<void> announce(String title, String body) async {
    try {
      _notice.show(
        'g.announced',
        args: {'count': '${await _repo.announce(title, body)}'},
      );
    } catch (e) {
      _notice.fail(e);
    }
  }

  Future<void> requestDelegation(String note) async {
    try {
      await _repo.requestDelegation(note);
      _notice.show('g.requested');
    } catch (e) {
      _notice.fail(e);
    }
  }
}
