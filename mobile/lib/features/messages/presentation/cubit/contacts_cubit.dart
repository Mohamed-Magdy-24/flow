import 'package:flow_mobile/features/messages/domain/entities/message_dtos.dart';
import 'package:flow_mobile/features/messages/domain/repositories/messaging_repository.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// The people this account may message, loaded for the new-conversation sheet.
/// Nothing loads until [load] is called: the sheet decides when.
class ContactsCubit extends ResourceCubit<List<ContactDto>> {
  ContactsCubit(MessagingRepository repo)
    : _repo = repo,
      super(repo.contacts, autoLoad: false);
  final MessagingRepository _repo;

  // load() is inherited: it returns the list and rethrows on failure, so the
  // caller can report why, while the state still carries the failure.

  /// Opens (or finds) the conversation with [userId] and returns its id.
  Future<String> open(String userId) => _repo.open(userId);
}
