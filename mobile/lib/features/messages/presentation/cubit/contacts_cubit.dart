import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/messages/domain/repositories/messaging_repository.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// The people this account may message, loaded for the new-conversation sheet.
class ContactsCubit extends Cubit<ResourceState<List<JsonMap>>> {
  ContactsCubit(this._repo) : super(const ResourceLoading());
  final MessagingRepository _repo;

  /// Loads the contact list. Returns it and rethrows on failure, so the caller can report why.
  Future<List<JsonMap>> load() async {
    emit(const ResourceLoading());
    try {
      final items = await _repo.contacts();
      if (!isClosed) emit(ResourceLoaded(items));
      return items;
    } catch (e) {
      if (!isClosed) emit(ResourceFailed(Failure.from(e)));
      rethrow;
    }
  }

  /// Opens (or finds) the conversation with [userId] and returns its id.
  Future<String> open(String userId) => _repo.open(userId);
}
