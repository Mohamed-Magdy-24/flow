import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/features/pending_changes/data/dtos/pending_change_dto.dart';
import 'package:flow_mobile/features/pending_changes/domain/entities/pending_change.dart';
import 'package:flow_mobile/features/pending_changes/domain/repositories/pending_change_repository.dart';

class PendingChangeRepositoryImpl implements PendingChangeRepository {
  const PendingChangeRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<PendingChangeQueue> queue({bool mine = false}) async =>
      PendingChangeDto.queue(
        await _api.getDto(ApiPaths.privilegeChanges(mine: mine)),
      );

  @override
  Future<PendingChange> decide(
    String id,
    PendingDecision decision, {
    String note = '',
  }) async => PendingChangeDto.fromPayload(
    await _api.postDto(ApiPaths.privilegeChangeAction(id, decision.name), {
      if (decision != PendingDecision.cancel && note.trim().isNotEmpty)
        'note': note.trim(),
    }),
  );
}
