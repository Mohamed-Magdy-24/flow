import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/documents/domain/repositories/paper_extras_repository.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_extras_dto.dart';

class PaperExtrasRepositoryImpl implements PaperExtrasRepository {
  PaperExtrasRepositoryImpl(this._api);

  final ApiClient _api;

  @override
  Future<PaperExtrasDto> extras(String documentId) async =>
      PaperExtrasDto.fromPayload(
        await _api.getDto('/documents/$documentId/extras'),
      );

  @override
  Future<List<RecurringPaperDto>> recurringRules() async =>
      (await _api.getDto('/recurring-papers'))
          .list('items')
          .map(RecurringPaperDto.fromPayload)
          .toList();

  @override
  Future<void> setFollowing(String documentId, {required bool following}) =>
      following
      ? _api.post('/documents/$documentId/follow', const {})
      : _api.delete('/documents/$documentId/follow');

  @override
  Future<void> createRecurring(String documentId, {required String cadence}) =>
      _api.post('/documents/$documentId/recurring', {'cadence': cadence});

  @override
  Future<void> setRuleActive(String ruleId, {required bool active}) =>
      _api.patch('/recurring-papers/$ruleId', {'active': active});

  @override
  Future<void> deleteRule(String ruleId) =>
      _api.delete('/recurring-papers/$ruleId');
}
